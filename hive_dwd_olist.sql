-- ============================================================
-- Olist DWD Layer SQL
-- 来源: etl_runner.py 产出的 data/processed/order_items_enriched_clean.csv
-- 目标: 形成 DWD 订单明细事实表（按天分区，包含异常订单过滤与销售额计算）
-- ============================================================

CREATE DATABASE IF NOT EXISTS dw_olist;
USE dw_olist;

SET hive.exec.dynamic.partition=true;
SET hive.exec.dynamic.partition.mode=nonstrict;

-- 1) ODS: 接收 Python ETL 产出的宽表明细
DROP TABLE IF EXISTS ods_order_items_enriched;
CREATE EXTERNAL TABLE ods_order_items_enriched (
    order_id                          STRING,
    order_item_id                     STRING,
    product_id                        STRING,
    seller_id                         STRING,
    shipping_limit_date               STRING,
    price                             STRING,
    freight_value                     STRING,
    customer_id                       STRING,
    order_status                      STRING,
    order_purchase_timestamp          STRING,
    order_approved_at                 STRING,
    order_delivered_carrier_date      STRING,
    order_delivered_customer_date     STRING,
    order_estimated_delivery_date     STRING,
    product_category_name             STRING,
    product_category_name_english     STRING,
    item_sales_amount                 STRING,
    item_pay_amount                   STRING,
    is_abnormal_order                 STRING
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE;

-- 根据你本机路径修改
-- LOAD DATA LOCAL INPATH '/path/to/data/processed/order_items_enriched_clean.csv'
-- OVERWRITE INTO TABLE ods_order_items_enriched;


-- 2) DWD: 订单明细事实表（日分区）
DROP TABLE IF EXISTS dwd_fact_order_item_di;
CREATE TABLE dwd_fact_order_item_di (
    order_id                          STRING,
    order_item_id                     INT,
    product_id                        STRING,
    seller_id                         STRING,
    customer_id                       STRING,

    order_status                      STRING,
    order_purchase_ts                 TIMESTAMP,
    order_approved_ts                 TIMESTAMP,
    delivered_carrier_ts              TIMESTAMP,
    delivered_customer_ts             TIMESTAMP,
    estimated_delivery_ts             TIMESTAMP,

    category_pt                       STRING,
    category_en                       STRING,

    item_price                        DECIMAL(12,2),
    item_freight                      DECIMAL(12,2),

    -- 销售额口径1：商品销售额（不含运费）
    sales_amount                      DECIMAL(14,2),
    -- 销售额口径2：实付金额（商品+运费）
    pay_amount                        DECIMAL(14,2)
)
PARTITIONED BY (dt STRING)
STORED AS ORC;


-- 3) 写入 DWD（核心逻辑）
INSERT OVERWRITE TABLE dwd_fact_order_item_di PARTITION (dt)
SELECT
    t.order_id,
    CAST(t.order_item_id AS INT)                                                        AS order_item_id,
    t.product_id,
    t.seller_id,
    t.customer_id,

    t.order_status,
    CAST(t.order_purchase_timestamp AS TIMESTAMP)                                       AS order_purchase_ts,
    CAST(t.order_approved_at AS TIMESTAMP)                                              AS order_approved_ts,
    CAST(t.order_delivered_carrier_date AS TIMESTAMP)                                   AS delivered_carrier_ts,
    CAST(t.order_delivered_customer_date AS TIMESTAMP)                                  AS delivered_customer_ts,
    CAST(t.order_estimated_delivery_date AS TIMESTAMP)                                  AS estimated_delivery_ts,

    t.product_category_name                                                             AS category_pt,
    COALESCE(t.product_category_name_english, 'unknown')                                AS category_en,

    CAST(t.price AS DECIMAL(12,2))                                                      AS item_price,
    CAST(t.freight_value AS DECIMAL(12,2))                                              AS item_freight,

    -- 销售额计算逻辑（显式）
    CAST(t.price AS DECIMAL(12,2))                                                      AS sales_amount,
    CAST(CAST(t.price AS DECIMAL(12,2)) + CAST(t.freight_value AS DECIMAL(12,2))
         AS DECIMAL(14,2))                                                              AS pay_amount,

    SUBSTR(t.order_purchase_timestamp, 1, 10)                                           AS dt
FROM ods_order_items_enriched t
WHERE 1=1
  -- 异常订单过滤逻辑（显式）
  AND CAST(t.is_abnormal_order AS INT) = 0
  AND t.order_status NOT IN ('canceled', 'unavailable')
  AND unix_timestamp(t.order_purchase_timestamp, 'yyyy-MM-dd HH:mm:ss') IS NOT NULL
  AND CAST(t.price AS DOUBLE) > 0
  AND CAST(t.freight_value AS DOUBLE) >= 0
  AND (
      t.order_delivered_customer_date IS NULL
      OR unix_timestamp(t.order_delivered_customer_date, 'yyyy-MM-dd HH:mm:ss')
         >= unix_timestamp(t.order_purchase_timestamp, 'yyyy-MM-dd HH:mm:ss')
  );


-- 4) 可选：DWD 层日汇总校验（核对销售额）
DROP TABLE IF EXISTS dwd_fact_order_item_day_ck;
CREATE TABLE dwd_fact_order_item_day_ck STORED AS ORC AS
SELECT
    dt,
    COUNT(1)                                              AS item_cnt,
    COUNT(DISTINCT order_id)                              AS order_cnt,
    CAST(SUM(sales_amount) AS DECIMAL(18,2))              AS sales_amount_sum,
    CAST(SUM(pay_amount) AS DECIMAL(18,2))                AS pay_amount_sum
FROM dwd_fact_order_item_di
GROUP BY dt;
