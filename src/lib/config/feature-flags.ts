export interface FeatureFlags {
	enableScenarioEditingShell: boolean;
	enableCockpitTimelineShell: boolean;
	enableBaselineScenarioSeed: boolean;
	enableInvenTreeIntegration: boolean;
	enablePlanningServices: boolean;
}

export const featureFlags: FeatureFlags = {
	enableScenarioEditingShell: true,
	enableCockpitTimelineShell: true,
	enableBaselineScenarioSeed: true,
	enableInvenTreeIntegration: false,
	enablePlanningServices: false
};
