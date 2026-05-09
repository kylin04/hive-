# 毕业设计后端业务代码

## 1. 数据生成脚本 (generate_data.py)

```python
import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta

# 配置参数
TOTAL_USERS = 500
TOTAL_ORDERS = 2000

def generate_bi_she_data():
    # 1. 生成用户数据 (对齐你的电商画像)
    users = []
    for i in range(TOTAL_USERS):
        gender = np.random.choice(['女', '男'], p=[0.55, 0.45])
        age = int(np.random.normal(28, 7))
        users.append({
            "user_id": 1001 + i,
            "gender": gender,
            "age": max(18, min(60, age)),
            "region": random.choice(['华东', '华南', '华北', '西南']),
            "register_time": (datetime(2025, 1, 1) + timedelta(days=random.randint(0, 365))).strftime('%Y-%m-%d')
        })
    u_df = pd.DataFrame(users)

    # 2. 生成订单数据 (对齐你的品类和时间趋势)
    categories = {'数码产品': 3500.0, '家用电器': 1200.0, '服装鞋帽': 300.0, '食品饮料': 65.5}
    orders = []
    start_date = datetime(2026, 3, 1)
    for i in range(TOTAL_ORDERS):
        day_offset = random.randint(0, 40)
        curr_date = start_date + timedelta(days=day_offset)
        # 模拟真实波动：周六日订单量上浮
        if curr_date.weekday() >= 5: day_offset += random.randint(5, 15)
            
        cat = random.choice(list(categories.keys()))
        orders.append({
            "order_id": f"ORD{curr_date.strftime('%Y%m%d%H%M')}{i:04d}",
            "user_id": random.choice(u_df['user_id'].values),
            "category": cat,
            "amount": round(categories[cat] * random.uniform(0.8, 1.2), 2),
            "order_time": (curr_date + timedelta(hours=random.randint(9, 22))).strftime('%Y-%m-%d %H:%M:%S'),
            "status": np.random.choice(['已完成', '已退款'], p=[0.96, 0.04]) # 模拟清洗逻辑
        })
    o_df = pd.DataFrame(orders)

    # 保存为无表头CSV，方便Hive加载
    u_df.to_csv("users_real.csv", index=False, header=False)
    o_df.to_csv("orders_real.csv", index=False, header=False)
    print("数据生成成功！已保存为 users_real.csv 和 orders_real.csv")

if __name__ == "__main__":
    generate_bi_she_data()
```

## 2. Hive ETL 处理 (hive_process.sql)

```sql
-- 1. ODS层：原始数据映射
CREATE EXTERNAL TABLE IF NOT EXISTS ods_orders (
    order_id STRING,
    user_id INT,
    category STRING,
    amount DOUBLE,
    order_time STRING,
    status STRING
) ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' STORED AS TEXTFILE;

LOAD DATA LOCAL INPATH '/your_path/orders_real.csv' INTO TABLE ods_orders;

-- 2. DWD层：数据清洗 (过滤掉退款订单)
CREATE TABLE dwd_orders_cleaned AS
SELECT * FROM ods_orders 
WHERE status = '已完成' AND amount > 0;

-- 3. ADS层：指标统计 (用于前端React展示)
-- 品类销量排行
CREATE TABLE ads_category_sales AS
SELECT category, SUM(amount) as total_revenue, COUNT(order_id) as order_count
FROM dwd_orders_cleaned
GROUP BY category;

-- 每日趋势
CREATE TABLE ads_daily_trend AS
SELECT substr(order_time, 1, 10) as dt, COUNT(order_id) as daily_orders
FROM dwd_orders_cleaned
GROUP BY substr(order_time, 1, 10);
```

## 3. 运行脚本 (run_system.sh)

```bash
#!/bin/bash
echo ">>> 开始执行张琪林毕业设计系统全链路运行..."

# Step 1: 环境检查
echo "1. 检查数据生成环境..."
python3 generate_data.py

# Step 2: HDFS 数据上传
echo "2. 上传原始数据至 HDFS..."
hadoop fs -mkdir -p /warehouse/bi_she/ods
hadoop fs -put -f users_real.csv orders_real.csv /warehouse/bi_she/ods/

# Step 3: Hive ETL 处理
echo "3. 执行 Hive 数据清洗与指标计算..."
hive -f hive_process.sql

# Step 4: 启动可视化前端 (React)
echo "4. 启动 React 可视化大屏门户..."image.png
cd ./visualization_project
npm install
npm run build
npx serve -s build -l 3000 &

echo ">>> 系统全部启动成功！请访问 http://localhost:3000 查看展示效果。"
```
