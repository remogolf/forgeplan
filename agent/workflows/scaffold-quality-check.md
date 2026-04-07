# Scaffold Quality Check

Use this when reviewing foundation work.

## Check

- Are routes thin and mostly compositional?
- Are domain concepts represented in `src/lib/domain` instead of scattered local types?
- Are planning stages explicit in `src/lib/services/planning`?
- Are stores thin and state-oriented?
- Are integration boundaries isolated in `src/lib/services/inventree`?
- Is the SO -> FG -> BO -> component -> PO -> feasibility -> SO impact chain still visible?
- Did any component start doing planning math?
- Did any route or store become a hidden service?
