import { shownName } from "../simulation/scenarios";
import type { PlannerName, Scenario } from "../simulation/types";

type ControlPanelProps = {
  scenarios: Scenario[];
  selectedScenarioName: string;
  selectedPlanner: PlannerName;
  isAnimating: boolean;
  onScenarioChange: (scenarioName: string) => void;
  onPlannerChange: (planner: PlannerName) => void;
  onPlanPath: () => void;
  onVisualizeSearch: () => void;
};

const plannerOptions: PlannerName[] = ["BFS", "A*", "Dijkstra"];

export default function ControlPanel({
  scenarios,
  selectedScenarioName,
  selectedPlanner,
  isAnimating,
  onScenarioChange,
  onPlannerChange,
  onPlanPath,
  onVisualizeSearch,
}: ControlPanelProps) {
  return (
    <section className="panel">
      <h2>Controls</h2>

      <label className="control-label" htmlFor="scenario-select">
        Scenario
      </label>
      <select
        id="scenario-select"
        value={selectedScenarioName}
        disabled={isAnimating}
        onChange={(event) => onScenarioChange(event.target.value)}
      >
        {scenarios.map((scenario) => (
          <option key={scenario.name} value={scenario.name}>
            {shownName(scenario)}
          </option>
        ))}
      </select>

      <label className="control-label" htmlFor="planner-select">
        Path planner
      </label>
      <select
        id="planner-select"
        value={selectedPlanner}
        disabled={isAnimating}
        onChange={(event) => onPlannerChange(event.target.value as PlannerName)}
      >
        {plannerOptions.map((planner) => (
          <option key={planner} value={planner}>
            {planner}
          </option>
        ))}
      </select>

      <div className="control-actions">
        <button type="button" className="secondary-button" disabled={isAnimating} onClick={onPlanPath}>
          Plan path
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={isAnimating}
          onClick={onVisualizeSearch}
        >
          Show the search
        </button>
      </div>

      <p className="control-note">
        BFS treats all traversable cells equally. A* and Dijkstra use terrain
        costs to plan lower-cost paths through rough and slow zones. Reset stops
        an active animation.
      </p>
    </section>
  );
}
