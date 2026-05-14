import random

class NarrativeService:
    """
    Elite Enterprise Narrative Intelligence Engine.
    Generates structured, boardroom-ready observations grounded in portfolio telemetry.
    """

    def generate_executive_summary(self, kpis):
        total = kpis.get('total_projects', 0)
        health = kpis.get('health_index', 0)
        delayed = kpis.get('delayed', 0)
        
        status = "OPERATIONALLY ALIGNED" if health > 85 else "VARIANCE-SENSITIVE"
        
        return {
            "context": f"Global portfolio assessment encompassing {total} project nodes.",
            "observation": f"The unified delivery baseline is currently {status} with a cumulative health index of {health:.1f}%.",
            "impact": f"Detected {delayed} project clusters requiring structural intervention to preserve margin integrity.",
            "recommendation": "Initialize synchronization sprints to neutralize identified schedule variance."
        }

    def generate_portfolio_intelligence(self, kpis):
        completion = kpis.get('completion_rate', 0)
        return {
            "context": "Enterprise-wide asset distribution and throughput analysis.",
            "observation": f"Current portfolio maturity is tracked at {completion:.1f}% against the baseline charter.",
            "impact": "Structural execution velocity is currently sufficient to preserve primary milestones.",
            "recommendation": "Maintain current resource density while optimizing logistical hand-off protocols."
        }

    def generate_operational_health_audit(self, kpis):
        delayed = kpis.get('delayed', 0)
        drift = kpis.get('execution_drift', 0)
        return {
            "context": "Systemic evaluation of critical path nodes and execution health.",
            "observation": f"Detected {delayed} project clusters operating outside of nominal variance thresholds.",
            "impact": f"Observed execution drift of {drift:.1f}% indicates localized capacity bottlenecks.",
            "recommendation": "Activate secondary supply chain protocols for all variance-sensitive project nodes."
        }

    def generate_risk_narrative(self, kpis):
        temp = kpis.get('risk_temperature', 0)
        risk_count = kpis.get('high_risk', 0)
        severity = "EXECUTION-CRITICAL" if temp > 60 else "BASELINE COMPLIANT"
        
        return {
            "context": "Predictive risk exposure and multi-vector threat assessment.",
            "observation": f"Global risk temperature is registered at {temp:.1f}°, classified as {severity}.",
            "impact": f"Identified {risk_count} high-risk nodes pose a non-linear threat to the unified schedule.",
            "recommendation": "Initialize risk-mitigation clusters for all projects with a temperature index exceeding 45°."
        }

    def generate_forecast_commentary(self, forecast):
        baseline = forecast.get('baseline_completion', 0)
        risk = forecast.get('risk_completion', 0)
        delta = risk - baseline
        
        return {
            "context": "Scenario simulation and predictive trajectory mapping.",
            "observation": f"Baseline completion projected in {baseline} days, with a risk-adjusted delta of +{delta} days.",
            "impact": f"Variance modeling suggests a {delta}-day potential erosion in high-tonnage modules.",
            "recommendation": f"Enforce daily operational synchronization to align with the {forecast.get('optimistic_completion', 0)}-day objective."
        }

    def generate_chart_explanations(self):
        """Provides explanatory intelligence for each dashboard chart."""
        return {
            "status": {
                "title": "Portfolio Status Distribution",
                "purpose": "Quantify operational readiness and project maturity across the unified portfolio.",
                "dataset": "Current project lifecycle states (Completed, Ongoing, Delayed, Yet to Start).",
                "interpretation": "A majority of projects in 'Completed' or 'Ongoing' states indicates healthy execution velocity.",
                "meaning": "Provides a high-level snapshot of total portfolio health and immediate delivery capacity."
            },
            "scurve": {
                "title": "Execution Velocity (S-Curve)",
                "purpose": "Measure cumulative production progress against the established delivery baseline.",
                "dataset": "Planned vs. Actual production tonnage tracked across project phases.",
                "interpretation": "Minimal variance between the baseline and actual curves signifies high-fidelity scheduling.",
                "meaning": "Essential for predicting end-of-quarter delivery milestones and schedule drift."
            },
            "performance": {
                "title": "Production Performance Audit",
                "purpose": "Analyze throughput efficiency for high-priority construction modules.",
                "dataset": "Planned tonnage vs. actual production volume per project node.",
                "interpretation": "Projects with high actual-to-planned ratios demonstrate superior operational maturity.",
                "meaning": "Identifies high-performing teams and highlights modules requiring immediate intervention."
            },
            "location": {
                "title": "Geographic Intelligence Matrix",
                "purpose": "Assess workload concentration and logistical regional distribution.",
                "dataset": "Total project volume and density mapped across active industrial zones.",
                "interpretation": "High density in specific regions indicates centralized supply chain dependencies.",
                "meaning": "Facilitates regional resource balancing and logistical optimization strategies."
            },
            "pareto": {
                "title": "Critical Workload Concentration (Pareto)",
                "purpose": "Identify the primary project nodes driving majority portfolio workload.",
                "dataset": "Ranked project balance tonnage against cumulative workload percentage.",
                "interpretation": "80% of pending workload is typically concentrated in the top 20% of project assets.",
                "meaning": "Ensures executive focus is directed toward the projects with maximum impact on completion."
            },
            "risk": {
                "title": "Predictive Risk Exposure",
                "purpose": "Quantify potential delays and schedule erosion risk per project node.",
                "dataset": "Calculated risk scores based on balance volume and current status weighting.",
                "interpretation": "Nodes with elevated scores represent high-variance threats to the global schedule.",
                "meaning": "Prioritizes mitigation resources for projects with the highest probability of non-linear delays."
            }
        }

    def generate_recovery_recommendations(self, kpis):
        delayed = kpis.get('delayed', 0)
        recs = [
            "Initialize 48-hour recovery sprints for high-variance clusters.",
            "Redistribute logistical surplus to preserve critical path of high-tonnage modules.",
            "Activate secondary supply chain protocols to mitigate identified procurement risks."
        ]
        if delayed > 5:
            recs.insert(0, "Escalate critical path delays to regional steering committee.")
        return recs

    def generate_executive_conclusion(self, kpis):
        health = kpis.get('health_index', 0)
        status = "STABLE" if health > 85 else "CRITICAL"
        return f"Portfolio Outlook: {status}. The enterprise remains {status.lower()} with targeted interventions required to protect core margins."

    def generate_strategic_outlook(self, kpis):
        health = kpis.get('health_index', 0)
        if health > 85:
            return "Intelligence-driven trajectories suggest a high-fidelity delivery path for the current quarter."
        return "Targeted recovery protocols must be initialized immediately to stabilize the delivery trajectory."
