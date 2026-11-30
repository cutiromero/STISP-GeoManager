import { lazy } from "react";
import { useLocation } from "react-router-dom";
import AgentRuntimeSwitch from "./AgentRuntimeSwitch";

const ClassicAgent = lazy(() => import("./AgentPage"));
const HermesAgent = lazy(() => import("./HermesPage"));

export default function AgentRuntimeRoute() {
  const { search } = useLocation();
  if (new URLSearchParams(search).get("runtime") === "hermes")
    return <HermesAgent />;
  return <ClassicAgent runtimeSwitch={<AgentRuntimeSwitch modern={false} />} />;
}
