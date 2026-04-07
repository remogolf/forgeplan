<script lang="ts">
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import type { ScenarioQuantityRule } from '$lib/domain/planning/scenario';
	import type { PlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';

	let {
		quantityRules,
		onRuleChange = () => undefined,
		onResetRule = () => undefined
	} = $props<{
		quantityRules: PlanningControlsViewModel['quantityRules'];
		onRuleChange?: (
			partId: string,
			field: keyof Pick<ScenarioQuantityRule, 'minimumOrderQuantity' | 'orderMultiple' | 'lotSize'>,
			value: string
		) => void;
		onResetRule?: (
			partId: string,
			field: keyof Pick<ScenarioQuantityRule, 'minimumOrderQuantity' | 'orderMultiple' | 'lotSize'>
		) => void;
	}>();
</script>

<section class="control-section">
	<header>
		<h3>Quantity Rules</h3>
		<p>Adjust deterministic quantity shaping for purchase recommendations.</p>
	</header>

	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th>Part</th>
					<th>MOQ</th>
					<th>Order multiple</th>
					<th>Lot size</th>
					<th>State</th>
				</tr>
			</thead>
			<tbody>
				{#each quantityRules.rows as row (row.partId)}
					<tr>
						<td>
							<strong>{row.partLabel}</strong>
							{#if row.errorMessages.length > 0}
								<div class="cell-error">{row.errorMessages[0]}</div>
							{/if}
						</td>
						<td>
							<input
								type="number"
								min="1"
								step="1"
								value={row.effectiveMinimumOrderQuantity ?? ''}
								onchange={(event) =>
									onRuleChange(
										row.partId,
										'minimumOrderQuantity',
										(event.currentTarget as HTMLInputElement).value
									)}
							/>
							<div class="rule-copy">Baseline {row.baselineMinimumOrderQuantity ?? 'Not set'}</div>
							<button type="button" onclick={() => onResetRule(row.partId, 'minimumOrderQuantity')}>
								Reset
							</button>
						</td>
						<td>
							<input
								type="number"
								min="1"
								step="1"
								value={row.effectiveOrderMultiple ?? ''}
								onchange={(event) =>
									onRuleChange(
										row.partId,
										'orderMultiple',
										(event.currentTarget as HTMLInputElement).value
									)}
							/>
							<div class="rule-copy">Baseline {row.baselineOrderMultiple ?? 'Not set'}</div>
							<button type="button" onclick={() => onResetRule(row.partId, 'orderMultiple')}>
								Reset
							</button>
						</td>
						<td>
							<input
								type="number"
								min="1"
								step="1"
								value={row.effectiveLotSize ?? ''}
								onchange={(event) =>
									onRuleChange(
										row.partId,
										'lotSize',
										(event.currentTarget as HTMLInputElement).value
									)}
							/>
							<div class="rule-copy">Baseline {row.baselineLotSize ?? 'Not set'}</div>
							<button type="button" onclick={() => onResetRule(row.partId, 'lotSize')}>
								Reset
							</button>
						</td>
						<td>
							<StatusBadge
								status={row.isOverridden ? 'warning' : 'on-time'}
								label={row.isOverridden ? 'Override' : 'Baseline'}
							/>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

