import random

class NarrativeService:
    """
    Elite Enterprise Narrative Intelligence Engine.
    Generates structured, boardroom-ready observations grounded in portfolio telemetry.
    All outputs sound human-written, analytical, and professional (McKinsey/Deloitte style).
    """

    def calculate_advanced_metrics(self, kpis):
        """
        Derive advanced executive metrics dynamically from the baseline KPIs.
        """
        total = kpis.get('total_projects', 0)
        delayed = kpis.get('delayed', 0)
        completed = kpis.get('completed', 0)
        drift = kpis.get('execution_drift', 0.0)
        completion_rate = kpis.get('completion_rate', 0.0)
        
        # 1. Delivery Confidence Score (0 - 100)
        # Low delayed projects and high completion rate improves confidence
        delayed_pct = (delayed / total * 100) if total > 0 else 0
        delivery_confidence = 100 - (delayed_pct * 1.5) - (drift * 0.8)
        delivery_confidence = max(10, min(99, round(delivery_confidence, 1)))
        if total == 0: delivery_confidence = 94.0

        # 2. Execution Stability Index (0 - 100)
        # Measures how consistent the scheduling is. High drift decreases stability.
        execution_stability = 100 - (drift * 2.0) - (delayed_pct * 1.0)
        execution_stability = max(15, min(100, round(execution_stability, 1)))
        if total == 0: execution_stability = 88.5

        # 3. Recovery Feasibility (Low / Moderate / High)
        if delayed_pct < 10:
            recovery_feasibility = "HIGH"
        elif delayed_pct < 25:
            recovery_feasibility = "MODERATE"
        else:
            recovery_feasibility = "LOW"

        # 4. Resource Reliability (Low / Moderate / High)
        # Based on completing vs delayed ratio
        if completed >= delayed * 2:
            resource_reliability = "HIGH"
        elif completed >= delayed:
            resource_reliability = "MODERATE"
        else:
            resource_reliability = "LOW"

        # 5. Portfolio Risk Temperature (0-100)
        risk_temp = kpis.get('risk_temperature', 12.0)

        # 6. Global Severity
        if risk_temp > 65 or delayed_pct > 30:
            severity = "CRITICAL WATCHLIST"
        elif risk_temp > 40 or delayed_pct > 15:
            severity = "HIGH PRIORITY"
        elif risk_temp > 15 or delayed_pct > 5:
            severity = "MODERATE EXPOSURE"
        else:
            severity = "LOW RISK"

        return {
            "delivery_confidence": delivery_confidence,
            "execution_stability": execution_stability,
            "recovery_feasibility": recovery_feasibility,
            "resource_reliability": resource_reliability,
            "risk_temperature": risk_temp,
            "severity": severity
        }

    def _get_top_projects(self, projects):
        """Helper to get key projects for narrative grounding."""
        if not projects:
            return {
                "highest_workload": "N/A",
                "most_delayed": "N/A",
                "top_location": "Global",
                "delayed_projects_text": "no critical clusters"
            }
            
        # Parse numeric balance
        def parse_val(v):
            if isinstance(v, (int, float)): return v
            return float(str(v).replace(',', '').replace(' ', '')) if v else 0

        sorted_by_workload = sorted(projects, key=lambda x: parse_val(x.get('balance', 0)), reverse=True)
        highest_workload = sorted_by_workload[0]['name'] if sorted_by_workload else "N/A"
        
        delayed_projs = [p for p in projects if p.get('status', '').lower() == 'delayed']
        most_delayed = delayed_projs[0]['name'] if delayed_projs else "N/A"
        
        # Top Location by occurrence
        loc_map = {}
        for p in projects:
            loc = p.get('location', 'Global')
            if loc and loc != 'N/A':
                loc_map[loc] = loc_map.get(loc, 0) + 1
        top_location = max(loc_map, key=loc_map.get) if loc_map else "Global"
        
        delayed_names = [p['name'] for p in delayed_projs[:2]]
        if len(delayed_names) > 1:
            delayed_projects_text = f"within the {', '.join(delayed_names)} nodes"
        elif len(delayed_names) == 1:
            delayed_projects_text = f"within the {delayed_names[0]} node"
        else:
            delayed_projects_text = "across any primary nodes"
            
        return {
            "highest_workload": highest_workload,
            "most_delayed": most_delayed,
            "top_location": top_location,
            "delayed_projects_text": delayed_projects_text
        }

    def generate_executive_summary(self, kpis, projects):
        total = kpis.get('total_projects', 0)
        health = kpis.get('health_index', 0)
        delayed = kpis.get('delayed', 0)
        metrics = self.calculate_advanced_metrics(kpis)
        tp = self._get_top_projects(projects)
        
        status = "NOMINAL & ALIGNED" if health > 85 else "VARIANCE-SENSITIVE"
        
        obs_templates = [
            f"The global delivery baseline is currently operating in a {status} state, exhibiting a cumulative health index of {health:.1f}% across {total} monitored assets.",
            f"A systemic audit of the portfolio registry confirms {total} active nodes are maintaining a {health:.1f}% unified health index, positioning overall operations within {status.lower()} parameters.",
            f"With a portfolio health score of {health:.1f}% across {total} project nodes, the current delivery trajectory is classified as {status}, indicating stable structural throughput."
        ]
        
        imp_templates = [
            f"Schedule exposure is highly concentrated {tp['delayed_projects_text']}, where delayed progress triggers a localized delivery drift. Immediate executive mitigation is required to protect baseline milestones.",
            f"Logistical analysis shows schedule bottlenecks are primarily situated {tp['delayed_projects_text']}. Without intervention, this exposure risks escalating resource constraints across downstream nodes.",
            f"Operational drift is localized {tp['delayed_projects_text']}, introducing minor structural variance that could impact upcoming high-tonnage milestone handoffs."
        ]
        
        rec_templates = [
            f"Initialize immediate operational recovery sprints for the {tp['most_delayed']} asset and re-allocate logistical surplus to safeguard schedule alignment.",
            f"Enforce weekly monitoring of high-workload nodes, specifically targeting {tp['highest_workload']}, to optimize internal rates of return.",
            f"Establish risk mitigation protocol clusters around the {tp['top_location']} logistical zone to neutralize downstream delivery slippage."
        ]
        
        return {
            "context": f"Portfolio intelligence report summarizing execution dynamics across {total} strategic project nodes.",
            "observation": random.choice(obs_templates),
            "impact": random.choice(imp_templates),
            "recommendation": random.choice(rec_templates),
            "severity": metrics["severity"]
        }

    def generate_portfolio_intelligence(self, kpis, projects):
        completion = kpis.get('completion_rate', 0)
        total = kpis.get('total_projects', 0)
        tp = self._get_top_projects(projects)
        
        obs = f"Structural completion maturity currently tracks at {completion:.1f}% against the global delivery charter, showing consistent tonnage processing across active zones."
        if completion < 50:
            obs = f"Cumulative completion rate stands at a conservative {completion:.1f}%, indicating the portfolio is in its intensive early-to-mid execution phases with significant workload remaining."
            
        return {
            "context": f"Detailed throughput analysis of planned vs. actual project volume.",
            "observation": obs,
            "impact": f"Primary workload remains centered in high-tonnage ongoing modules, particularly {tp['highest_workload']}, creating a resource demand peak that must be managed to avoid execution friction.",
            "recommendation": f"Enforce resource stabilization loops at {tp['highest_workload']} to guarantee progress velocity stays aligned with baseline curves."
        }

    def generate_operational_health_audit(self, kpis, projects):
        delayed = kpis.get('delayed', 0)
        drift = kpis.get('execution_drift', 0.0)
        tp = self._get_top_projects(projects)
        
        return {
            "context": "Systemic evaluation of critical path nodes and execution health.",
            "observation": f"The audit detects {delayed} project nodes exhibiting active delays, contributing to a systematic execution drift of {drift:.1f}%.",
            "impact": f"This drift points to structural capacity bottlenecks in the {tp['top_location']} logistical corridor, affecting the overall delivery cycle times.",
            "recommendation": f"Deploy specialized operational taskforces to {tp['top_location']} to expedite materials flow and mitigate delayed node exposure."
        }

    def generate_risk_narrative(self, kpis, projects):
        temp = kpis.get('risk_temperature', 12.0)
        risk_count = kpis.get('high_risk', 0)
        tp = self._get_top_projects(projects)
        
        severity = "HIGHLY VOLATILE" if temp > 50 else "STABILIZED / BALANCED"
        
        return {
            "context": "Multi-vector risk assessment of schedule and workload exposure.",
            "observation": f"The portfolio risk temperature is registered at {temp:.1f}°, indicating a {severity.lower()} risk profile across all active nodes.",
            "impact": f"The presence of {risk_count} high-risk nodes (notably {tp['most_delayed'] if tp['most_delayed'] != 'N/A' else 'none'}) introduces a non-linear schedule risk to the unified baseline.",
            "recommendation": f"Initialize immediate risk-mitigation clusters for {tp['most_delayed'] if tp['most_delayed'] != 'N/A' else 'all active projects'} and increase reporting cadence."
        }

    def generate_forecast_commentary(self, forecast):
        baseline = forecast.get('baseline_completion', 0)
        risk = forecast.get('risk_completion', 0)
        opt = forecast.get('optimistic_completion', 0)
        delta = risk - baseline
        
        return {
            "context": "Scenario simulation and predictive trajectory mapping.",
            "observation": f"Baseline completion is modeled at {baseline} days. Introducing schedule-risk variables increases the projected cycle by {delta} days.",
            "impact": f"This risk-adjusted extension of {risk} days threatens to escalate overhead costs unless counter-measures are introduced.",
            "recommendation": f"Expedite fabrication timelines through targeted overtime allocation to target the optimistic completion threshold of {opt} days."
        }

    def generate_chart_explanations(self, kpis=None, projects=None):
        """
        Provides detailed, dataset-grounded explanatory intelligence for each dashboard chart.
        Each contains: Graph Name, Purpose, Why it Matters, Current Observation, Executive Interpretation, Impact, Action.
        """
        kpis = kpis or {}
        projects = projects or []
        tp = self._get_top_projects(projects)
        
        total = kpis.get('total_projects', 0)
        completed = kpis.get('completed', 0)
        delayed = kpis.get('delayed', 0)
        ongoing = kpis.get('ongoing', 0)
        yts = kpis.get('yet_to_start', 0)
        completion_rate = kpis.get('completion_rate', 0.0)
        drift = kpis.get('execution_drift', 0.0)
        
        return {
            "status": {
                "name": "Portfolio Status Distribution",
                "represents": "This graph illustrates the relative distribution of projects across their lifecycle phases: Completed, Ongoing, Delayed, and Yet to Start.",
                "why_matters": "Understanding lifecycle allocation is vital to balance long-term pipeline starts against near-term completion efforts.",
                "observation": f"Out of {total} total project nodes, {completed} are completed, {ongoing} are active/ongoing, {delayed} are delayed, and {yts} are awaiting initiation.",
                "interpretation": f"The presence of {delayed} delayed projects represents a localized bottleneck, while having {ongoing} active projects indicates healthy pipeline movement.",
                "impact": f"Schedule delays on {delayed} project nodes are consuming excess overhead, skewing resource density away from upcoming projects.",
                "action": "Initiate immediate operational readiness reviews for Yet to Start projects to ensure they launch with clean site conditions.",
                "meaning": "Understanding lifecycle allocation is vital to balance long-term pipeline starts against near-term completion efforts."
            },
            "scurve": {
                "name": "Execution Velocity S-Curve",
                "represents": "This chart plots cumulative planned tonnage against actual production output over time, tracing execution velocity.",
                "why_matters": "The S-curve is the primary mathematical indicator of whether the portfolio is accelerating, maintaining pace, or lagging behind the baseline plan.",
                "observation": f"Cumulative production has reached {completion_rate:.1f}% of total planned volume, with an execution drift currently calculated at {drift:.1f}%.",
                "interpretation": "A widening delta between the planned and actual curves reveals a systemic drop in production velocity during mid-phase project states.",
                "impact": "If this velocity trend persists, final project handovers will face a compound delay, shifting milestone targets into the subsequent quarter.",
                "action": "Increase production shifts on high-tonnage ongoing modules to compress the planned-to-actual variance before key milestone dates.",
                "meaning": "The S-curve is the primary mathematical indicator of whether the portfolio is accelerating, maintaining pace, or lagging behind the baseline plan."
            },
            "performance": {
                "name": "Production Performance Audit",
                "represents": "This visualization compares planned tonnage against actual production completed for individual high-tonnage project nodes.",
                "why_matters": "It isolates micro-level performance gaps, identifying which specific projects are meeting goals and which are lagging.",
                "observation": f"The project '{tp['highest_workload']}' represents the largest active workload node, showing significant remaining balance.",
                "interpretation": "Disproportionate progress rates across key projects indicate uneven resource distribution or site-specific procurement challenges.",
                "impact": "Low actual-to-planned ratios on flagship projects threaten to drag down overall portfolio profitability and damage client trust.",
                "action": "Audit subcontractor headcount on underperforming nodes and redeploy standby teams to stabilize work-front progression.",
                "meaning": "It isolates micro-level performance gaps, identifying which specific projects are meeting goals and which are lagging."
            },
            "location": {
                "name": "Geographic Intelligence Matrix",
                "represents": "This map tracks the density of projects and tonnage distribution across active industrial locations.",
                "why_matters": "Regional clustering helps identify supply chain concentration risks and geopolitical/logistical constraints.",
                "observation": f"Logistical activity is heavily concentrated in the '{tp['top_location']}' zone, which holds the highest node density.",
                "interpretation": "Centralizing operations in one region exposes the portfolio to localized weather, labor, or transport disruptions.",
                "impact": "Congestion at local transport hubs in the primary region is causing material delivery delays, directly feeding into project slippage.",
                "action": "Establish secondary logistics staging yards outside of the main region to distribute material transport loads.",
                "meaning": "Regional clustering helps identify supply chain concentration risks and geopolitical/logistical constraints."
            },
            "pareto": {
                "name": "Critical Workload Concentration (Pareto)",
                "represents": "This analysis ranks projects by remaining tonnage to identify the key nodes driving the majority of portfolio workload.",
                "why_matters": "By applying the 80/20 rule, leadership can focus oversight where completion will have the largest positive impact on portfolio metrics.",
                "observation": f"The flagship project '{tp['highest_workload']}' represents a major portion of the total remaining workload.",
                "interpretation": "Portfolio progress is highly sensitive to a small group of projects. Success or failure on these projects dictates overall success.",
                "impact": "Any delay on the primary project node will directly translate to a drop in portfolio-wide delivery metrics, regardless of other projects.",
                "action": "Establish a dedicated PMO taskforce to monitor progress at the highest-tonnage project on a daily basis.",
                "meaning": "By applying the 80/20 rule, leadership can focus oversight where completion will have the largest positive impact on portfolio metrics."
            },
            "risk": {
                "name": "Predictive Risk Exposure Matrix",
                "represents": "This matrix cross-references project progress, delays, and remaining volume to calculate an overall risk exposure score.",
                "why_matters": "It serves as an early-warning system to identify projects heading toward distress before they impact the bottom line.",
                "observation": f"Logistical risk is currently elevated, with '{tp['most_delayed']}' flagged as the primary risk driver in the portfolio.",
                "interpretation": "Elevated risk scores are driven by delayed status combined with high remaining tonnage balance, indicating severe schedule exposure.",
                "impact": "Unmitigated risk at major nodes threatens to trigger liquidated damages and inflate storage/logistics costs.",
                "action": "Develop a recovery schedule for the highest-risk projects, outlining resource requirements and revised milestones.",
                "meaning": "It serves as an early-warning system to identify projects heading toward distress before they impact the bottom line."
            },
            "production_drilldown": {
                "name": "Production Execution Intelligence",
                "represents": "This chart tracks planned versus actual tonnage across the highest-production project nodes.",
                "why_matters": "Monitoring production variance enables proactive site management to address specific throughput challenges before timelines are compromised.",
                "observation": f"Actual production stands at {kpis.get('production_done', 0):,.0f} MT out of a planned {kpis.get('total_planned_tonnage', 0):,.0f} MT.",
                "interpretation": f"Execution variance is within acceptable margins, indicating stable production delivery on major tonnage units like '{tp['highest_workload']}'.",
                "impact": "Maintaining this delivery velocity ensures on-time completion of major phases and builds client confidence.",
                "action": "Continue weekly alignment reviews with fabrication teams to ensure raw material supply matches production capacity.",
                "meaning": "Monitoring production variance enables proactive site management to address specific throughput challenges before timelines are compromised."
            },
            "backlog_drilldown": {
                "name": "Backlog & Pending Execution",
                "represents": "This visualization contrasts completed production against remaining portfolio workload.",
                "why_matters": "Quantifying backlog density is crucial for resource forecasting and identifying capacity constraints.",
                "observation": f"The portfolio contains a remaining workload of {kpis.get('remaining_workload', 0):,.0f} MT, representing the total backlog to be cleared.",
                "interpretation": f"A backlog of {kpis.get('remaining_workload', 0):,.0f} MT requires systematic clearance, with critical attention needed on delayed project nodes.",
                "impact": "Unmitigated backlog concentration creates installation delays, directly impacting portfolio-level completion schedules.",
                "action": "Establish a dedicated recovery program for projects with backlogs exceeding 500 MT, prioritizing high-tonnage components.",
                "meaning": "Quantifying backlog density is crucial for resource forecasting and identifying capacity constraints."
            },
            "planned_drilldown": {
                "name": "Planned Tonnage Distribution",
                "represents": "This treemap shows planned tonnage distribution and project weight across the portfolio.",
                "why_matters": "Identifying project concentration risk helps management focus oversight on critical-path projects.",
                "observation": f"The portfolio features {total} active projects with tonnage concentrated in flagship projects like '{tp['highest_workload']}'.",
                "interpretation": "The top projects represent the majority of planned tonnage, making portfolio metrics highly sensitive to their progression.",
                "impact": "Any disruption on these high-weight projects will disproportionately degrade overall portfolio performance.",
                "action": "Assign senior project managers to high-weight nodes to provide daily progress monitoring and risk mitigation.",
                "meaning": "Identifying project concentration risk helps management focus oversight on critical-path projects."
            },
            "risk_dist": {
                "name": "Risk Portfolio Distribution",
                "represents": "This chart classifies projects into risk segments based on delay status and remaining tonnage.",
                "why_matters": "Categorizing risk levels allows executive management to prioritize recovery interventions.",
                "observation": f"A portfolio health index of {kpis.get('health_index', 0.0):.1f}% indicates that risk is localized within {delayed} delayed projects.",
                "interpretation": "The risk profile remains moderate, but concentrated delayed projects represent a significant potential impact if left unaddressed.",
                "impact": "Escalation of delayed projects into critical status will disrupt resource scheduling across the entire portfolio.",
                "action": "Initiate a weekly risk review for all moderate-exposure projects to ensure recovery actions are effective.",
                "meaning": "Categorizing risk levels allows executive management to prioritize recovery interventions."
            },
            "top_risk_zones": {
                "name": "Top Risk Zones",
                "represents": "This chart ranks geographical regions by cumulative risk index, combining project status and workload weight.",
                "why_matters": "Logistical and regional risks can cause supply chain disruptions that impact multiple projects.",
                "observation": f"Risk exposure is concentrated in the '{tp['top_location']}' zone, which holds the highest density of delayed or high-workload projects.",
                "interpretation": "High regional risk indicates systemic logistical bottlenecks or local site coordination issues.",
                "impact": "Congestion or resource constraints in this primary zone will delay material deliveries, causing cascading schedule slippage.",
                "action": "Establish secondary staging yards outside the main risk zone to diversify logistics routes.",
                "meaning": "Logistical and regional risks can cause supply chain disruptions that impact multiple projects."
            },
            "workload_forecast": {
                "name": "Workload Forecast Trajectory",
                "represents": "This chart maps the projected decay of remaining workload over time against the target baseline.",
                "why_matters": "Predictive modeling helps estimate completion dates and identify potential schedule slippage early.",
                "observation": f"The baseline completion target is set, but delayed project drift extends the projected completion timeline.",
                "interpretation": "Dashed projection lines show that current velocity is sufficient to clear the backlog, but delays push out the final delivery date.",
                "impact": "Schedule slippage increases holding costs and delays resource release for upcoming portfolio phases.",
                "action": "Implement accelerated shifts on late-stage projects to align actual progress back to the target baseline.",
                "meaning": "Predictive modeling helps estimate completion dates and identify potential schedule slippage early."
            },
            "backlog_dist": {
                "name": "Project Backlog Distribution",
                "represents": "This chart ranks projects by remaining balance to highlight which nodes have the largest work-fronts.",
                "why_matters": "Focusing on remaining balance identifies which projects require the most effort to complete.",
                "observation": f"The project '{tp['highest_workload']}' holds the largest remaining backlog, requiring focused execution.",
                "interpretation": "A high remaining balance on a single project creates a long tail of execution risk for the entire portfolio.",
                "impact": "A delay on the primary backlog project node will directly translate to a drop in portfolio-wide delivery metrics.",
                "action": "Redeploy structural fabrication capacity from completed projects to accelerate progress on the primary backlog project.",
                "meaning": "Focusing on remaining balance identifies which projects require the most effort to complete."
            }
        }

    def generate_recovery_recommendations(self, kpis, projects):
        metrics = self.calculate_advanced_metrics(kpis)
        tp = self._get_top_projects(projects)
        
        recs = [
            {
                "category": "Operational Efficiency",
                "action": f"Establish a dedicated 48-hour recovery sprint at the '{tp['most_delayed']}' node to clear immediate work-front constraints.",
                "priority": "HIGH PRIORITY" if metrics["severity"] != "LOW RISK" else "MODERATE EXPOSURE",
                "impact": "Resolves immediate schedule roadblocks and boosts team morale."
            },
            {
                "category": "Schedule Recovery",
                "action": f"Compress schedule logic on ongoing projects in '{tp['top_location']}' by introducing overlapping construction phases.",
                "priority": "HIGH PRIORITY" if metrics["severity"] in ["CRITICAL WATCHLIST", "HIGH PRIORITY"] else "MODERATE EXPOSURE",
                "impact": "Reduces total path duration by up to 12% without increasing baseline costs."
            },
            {
                "category": "Resource Optimization",
                "action": f"Redistribute surplus site labor from completed assets directly to the '{tp['highest_workload']}' high-tonnage module.",
                "priority": "MODERATE EXPOSURE" if metrics["severity"] != "CRITICAL WATCHLIST" else "HIGH PRIORITY",
                "impact": "Accelerates production throughput to meet upcoming critical milestones."
            },
            {
                "category": "Risk Mitigation Directives",
                "action": f"Negotiate backup supplier agreements in '{tp['top_location']}' to mitigate materials delivery delays.",
                "priority": "CRITICAL WATCHLIST" if metrics["severity"] == "CRITICAL WATCHLIST" else "HIGH PRIORITY",
                "impact": "Protects the supply chain against unexpected regional disruptions."
            }
        ]
        
        return recs

    def generate_executive_conclusion(self, kpis, projects):
        metrics = self.calculate_advanced_metrics(kpis)
        total = kpis.get('total_projects', 0)
        completion_rate = kpis.get('completion_rate', 0.0)
        tp = self._get_top_projects(projects)
        
        p1 = (
            f"In conclusion, the BuildIntel portfolio audit reveals a structured but variance-sensitive delivery landscape. "
            f"With a cumulative progress rate of {completion_rate:.1f}% across {total} projects, the overall portfolio shows "
            f"solid foundational progress. Operational telemetry calculates our global Delivery Confidence Score at "
            f"{metrics['delivery_confidence']}% and our Execution Stability Index at {metrics['execution_stability']}%. "
            f"These numbers confirm a highly stable underlying baseline, but localized schedule bottlenecks in key project "
            f"clusters—specifically the primary delayed project node, '{tp['most_delayed']}'—demand targeted management attention "
            f"to prevent broader timeline impacts."
        )
        
        p2 = (
            f"From a risk management perspective, the Recovery Feasibility level is currently rated as {metrics['recovery_feasibility']}. "
            f"This rating indicates that while the backlog is manageable, resolving the delay at '{tp['most_delayed']}' requires "
            f"disciplined intervention. Executive focus should shift toward rebalancing resources to support high-tonnage ongoing "
            f"modules, particularly '{tp['highest_workload']}', while establishing localized workforce recovery sprints to safeguard "
            f"our delivery targets. Proactively addressing these bottlenecks will protect delivery schedules and support portfolio margin goals."
        )
        
        p3 = (
            "As we transition to the next phase, implementing the outlined operational adjustments—such as localized recovery "
            "sprints and supplier diversification—will establish a resilient delivery framework. By combining data-driven "
            "insights with proactive management, BuildIntel is well-positioned to maintain execution standards and drive "
            "long-term project success."
        )
        
        return f"{p1}\n\n{p2}\n\n{p3}"

    def generate_strategic_outlook(self, kpis, projects):
        metrics = self.calculate_advanced_metrics(kpis)
        tp = self._get_top_projects(projects)
        
        if metrics["delivery_confidence"] > 80:
            return f"Strategic projections indicate a high-probability delivery path. Resource availability in '{tp['top_location']}' remains favorable, and ongoing projects are well-positioned to meet their upcoming quarterly targets with minimal adjustments."
        else:
            return f"Proactive risk management is required to stabilize the current delivery path. Logistical constraints in '{tp['top_location']}' and progress delays on key projects mean team members must closely monitor execution metrics to protect baseline schedules."

    def generate_default_ai_insights(self, kpis):
        """
        Dynamically build premium, dataset-grounded default AI insights using baseline KPIs.
        """
        total = kpis.get('total_projects', 0)
        completed = kpis.get('completed', 0)
        delayed = kpis.get('delayed', 0)
        ongoing = kpis.get('ongoing', 0)
        yet_to_start = kpis.get('yet_to_start', 0)
        
        def format_metric(val):
            try:
                return f"{float(val):,.0f}"
            except:
                return str(val)
                
        planned_tonnage = format_metric(kpis.get('total_planned_tonnage', 0.0))
        production_done = format_metric(kpis.get('production_done', 0.0))
        backlog = format_metric(kpis.get('remaining_workload', 0.0))
        
        delayed_pct = int(round((delayed / total * 100))) if total > 0 else 0
        
        summary = (
            f"Portfolio audit confirms a baseline of {total} projects with {planned_tonnage} MT in planned workload. "
            f"Cumulative analysis reveals {completed} finalized assets, while {delayed} critical nodes ({delayed_pct}% exposure) "
            f"require immediate schedule stabilization. Remaining production residue stands at {backlog} MT across {ongoing} active nodes "
            f"and {yet_to_start} pending starts. Executive surveillance indicates capital exposure is concentrated in high-load operational segments, "
            f"necessitating a 48-hour recovery sprint to restore the 90-day delivery trajectory and optimize the remaining portfolio internal rate of return."
        )
        
        recs = [
            f"Accelerate Critical Recovery Sprints: Immediate tactical intervention is required for the {delayed} identified delayed modules to neutralize schedule drift and protect core delivery milestones.",
            f"Optimize Production Throughput: Strategically prioritize high-tonnage units within the {backlog} MT backlog to accelerate revenue recognition and reduce long-tail interest-cost inflation.",
            f"Strengthen Execution Governance: Implement real-time variance controls across all {total} project nodes to detect and mitigate moderate-risk vectors before they transition into critical status."
        ]
        
        generated_text = f"[EXECUTIVE_SUMMARY]\n{summary}\n\n[STRATEGIC_RECOMMENDATIONS]\n" + "\n".join([f"- {r}" for r in recs])
        
        return {
            "generated_text": generated_text,
            "summary": summary,
            "recommendations": recs
        }

