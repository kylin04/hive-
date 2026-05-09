import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta


def generate_bi_she_data():
    print("=" * 50)
    print(">>> 正在为 [张琪林] 的毕业设计生成模拟业务数据...")
    print("=" * 50)

    # 1. 模拟用户数据 (500条)
    users = []
    regions = ['华东', '华南', '华北', '西南', '华中']
    for i in range(500):
        users.append({
            "user_id": 1001 + i,
            "gender": np.random.choice(['女', '男'], p=[0.55, 0.45]),
            "age": int(np.random.normal(28, 8)),
            "region": random.choice(regions)
        })
    # 保存为用户表，不带表头
    pd.DataFrame(users).to_csv("users_real.csv", index=False, header=False)
    print(f">>> 成功生成 500 条用户数据: users_real.csv")

    # 2. 模拟商品订单数据 (2000条)
    # 定义品类和基准价格
    categories = {
        '数码产品': 4500.0,
        '家用电器': 1800.0,
        '服装鞋帽': 450.0,
        '食品饮料': 88.5
    }

    orders = []
    start_date = datetime(2026, 3, 1)  # 模拟最近一个多月的数据

    for i in range(2000):
        # 模拟时间分布，增加周末权重
        day_offset = random.randint(0, 42)
        order_date = start_date + timedelta(days=day_offset)

        cat = random.choice(list(categories.keys()))
        # 价格在基准线上浮动 20%
        price = round(categories[cat] * random.uniform(0.8, 1.2), 2)

        orders.append({
            "order_id": f"ORD{order_date.strftime('%Y%m%d')}{i:04d}",
            "user_id": random.randint(1001, 1500),
            "category": cat,
            "amount": price,
            "order_time": (order_date + timedelta(hours=random.randint(8, 23))).strftime('%Y-%m-%d %H:%M:%S'),
            "status": np.random.choice(['已完成', '已退款'], p=[0.97, 0.03])
        })

    # 保存为订单表，不带表头
    pd.DataFrame(orders).to_csv("orders_real.csv", index=False, header=False)
    print(f">>> 成功生成 2000 条订单流水: orders_real.csv")
    print("=" * 50)
    print(">>> 数据获取环节模拟完成！现在可以将文件上传至 HDFS。")


if __name__ == "__main__":
    generate_bi_she_data()