from inova_fastapi import TenantHeader, make_app, router_health

app = make_app("Inova Reporting Service", "0.1.0")
app.include_router(router_health("reporting", "0.1.0"))


@app.get("/reports/cash-flow")
def cash_flow_report(x_tenant_id: TenantHeader, period: str = "2026-06"):
    return {
        "tenant_id": x_tenant_id,
        "period": period,
        "inflow": 50000.0,
        "outflow": 32000.0,
        "net": 18000.0,
    }


@app.get("/reports/ap-aging")
def ap_aging(x_tenant_id: TenantHeader):
    return {"tenant_id": x_tenant_id, "buckets": {"0-30": 10000, "31-60": 5000, "61+": 2000}}
