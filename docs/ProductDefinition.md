Product definition

The dashboard exists to answer one question:

Given projected SO demand, current stock, BO capacity, BOM demand, and PO lead times, what can we actually deliver, what must we build, and what must we buy?

Everything in the app should serve that.

Core planning chain

This is the only logic that matters:

SO demand
→ creates finished goods shortage
→ creates BO demand
→ creates component demand
→ creates PO demand
→ causes material delays
→ shifts BO dates
→ shifts SO dates

That is the full system.

The 3 data layers

Keep these completely separate in code and UI.

1. Historical actuals

What already happened.

Examples:

shipped SO quantity
completed BO quantity
received PO quantity
stock movements
2. Current committed future

What already exists in InvenTree and is currently planned.

Examples:

open SO
open BO
open PO
current stock on hand
3. Scenario plan

What the dashboard simulates and recommends.

Examples:

projected SO demand
recommended BO schedule
recommended PO schedule
adjusted SO delivery dates

If these layers mix, the app becomes confusing immediately.

MVP scope

Do not build a giant platform first. Build this.

Inputs
current FG stock
current component stock
open SOs
open BOs
open POs
BOM structure
BO lead time
BO capacity per week
supplier lead time per part
MOQ / order multiple if needed
manual SO projection by week
Outputs
projected FG stock curve
recommended BO schedule
recommended PO schedule
delayed SO list
reason for each delay

That is enough for a very good first version.

Planning engine structure

The engine should be a pipeline, not a messy network of pages and callbacks.

Step 1: Build the demand timeline

Create a weekly bucketed timeline.

For each week:

committed SO demand
projected SO demand
total demand

Example:

Week	Committed SO	Projected SO	Total Demand
W1	5	0	5
W2	2	3	5
W3	0	4	4

This becomes the driver.

Step 2: Net finished goods

For the sold assembly, compute:

opening FG stock
incoming BO completions already committed
total demand
closing FG stock
shortage

Formula per bucket:

closing_fg = opening_fg + incoming_fg - demand

If closing FG goes negative, that negative amount becomes required new BO output.

This gives you the first shortage signal.

Step 3: Schedule BOs

Now generate BOs to cover FG shortages.

Respect:

BO lead time
weekly capacity
batch size if relevant

Each planned BO should have:

item / assembly
required output qty
start week
finish week
capacity status

If capacity is exceeded in a week, the BO slips to the next week with available capacity.

This is the first place where SO can become late.

Step 4: Explode BO demand into components

Take the planned BOs and explode them through the BOM.

Example:
If 1 FG unit needs:

2x Part A
1x Part B

and BO says build 10 units in W4, then component demand becomes:

Part A demand = 20 needed by BO start
Part B demand = 10 needed by BO start

Now do this for all BOs.

Step 5: Net component supply

For each component and each week:

opening stock
incoming POs already committed
gross demand from BOs
closing stock
shortage

Formula:

closing_component = opening_component + incoming_pos - gross_demand

If closing stock becomes negative, create PO demand.

Step 6: Schedule POs

For each component shortage:

calculate required receipt date
subtract supplier lead time
generate recommended PO release date

Respect:

MOQ
order multiple
existing incoming PO supply

Each recommended PO should have:

part
qty
required receipt week
release week
lateness flag

If release week is already in the past, that means the part cannot arrive in time.

That is the second place where BO slips.

Step 7: Feasibility correction

This is the crucial step most versions miss.

After making the “ideal” BO and PO schedule, run a correction pass:

If part receipt is later than BO start, move BO start right
If BO finish moves right, move FG availability right
If FG availability is later than SO due date, move SO delivery right

This is where the app becomes useful and honest.

Without this step, the dashboard is fantasy.

What the app should explain

Every delayed SO should have a reason.

Possible reasons:

no finished goods stock
BO capacity full
BO lead time too long
missing component stock
supplier lead time too long
open PO arrives too late

This should be explicit in the UI.

For example:

SO	Original Due	New Due	Delay	Reason
SO-1042	W5	W7	2 weeks	Part A receipt too late
SO-1048	W6	W8	2 weeks	BO capacity exceeded
SO-1053	W7	W7	0	On time

This table alone is very valuable.

Page layout

I would build this as one main dashboard page first.

Section 1: Demand

Top left.

Show:

SO demand by week
committed vs projected
editable projection input

This is where the user shapes the scenario.

Section 2: Master timeline

Top center / full width.

This is the main visual.

Show one time-phased chart with:

SO demand
BO completions
PO receipts

You can also add markers for:

stockout
delayed BO
delayed SO

This should be the core chart, not a decorative extra.

A good mental layout is:

row 1: SO demand / due dates
row 2: BO start and finish windows
row 3: PO release and receipt windows

So the user can visually see causality.

Section 3: FG plan

Middle left.

Table by week:

opening FG
demand
planned BO completions
closing FG
shortage / backlog

This tells whether the top-level product is covered.

Section 4: BO recommendations

Middle right.

List of recommended or adjusted BOs:

BO item
qty
start
finish
status
constraint reason

Status examples:

feasible
delayed by capacity
delayed by material
Section 5: PO recommendations

Bottom left.

List of recommended or adjusted POs:

part
qty
order date
receipt date
status
shortfall covered
too late flag
Section 6: SO impact

Bottom right.

List of SO outcomes:

SO reference
requested date
feasible date
on-time / delayed
root cause

This is the business-facing output.

Domain model

Keep the models simple and explicit.

Scenario input
ScenarioInput:
    horizon_weeks
    projection_by_week
    bo_capacity_by_week
    default_bo_lead_time
    supplier_lead_times
    moq_rules
Demand bucket
DemandBucket:
    week
    committed_so_qty
    projected_so_qty
    total_qty
FG plan bucket
FGPlanBucket:
    week
    opening_stock
    incoming_bo_qty
    demand_qty
    closing_stock
    shortage_qty
BO recommendation
BOPlanItem:
    assembly_id
    qty
    requested_finish_week
    planned_start_week
    planned_finish_week
    feasible
    delay_reason
Component plan bucket
ComponentPlanBucket:
    part_id
    week
    opening_stock
    incoming_po_qty
    gross_demand_qty
    closing_stock
    shortage_qty
PO recommendation
POPlanItem:
    part_id
    qty
    required_receipt_week
    planned_order_week
    planned_receipt_week
    feasible
    delay_reason
SO outcome
SOOutcome:
    so_id
    requested_week
    promised_week
    on_time
    delay_reason

These are enough for a clean engine.

Engine modules

Split the logic into a small number of modules.

1. data_loader

Reads from InvenTree and converts raw API data into internal clean models.

2. demand_planner

Combines actual SOs and manual projections into one demand timeline.

3. fg_netting

Calculates finished goods shortages over time.

4. bo_scheduler

Creates BO schedule from FG shortages and capacity rules.

5. bom_explosion

Turns BO output schedule into part demand schedule.

6. component_netting

Calculates component shortages over time.

7. po_scheduler

Creates PO schedule from shortages and lead times.

8. feasibility_pass

Pushes BO and SO dates right when materials or capacity are late.

9. dashboard_viewmodel

Transforms engine outputs into chart/table data for UI.

That is enough structure without overengineering.