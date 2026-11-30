import { Segmented } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import { useComputeText } from "../compute/ui";

export default function AgentRuntimeSwitch({ modern }: { modern: boolean }) {
  const ui = useComputeText();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Segmented
      size="small"
      aria-label={ui("智能体运行版本", "Agent runtime")}
      value={modern ? "hermes" : "classic"}
      options={[
        { value: "classic", label: ui("经典版", "Classic") },
        { value: "hermes", label: ui("新版", "New") },
      ]}
      onChange={(value) => {
        const query = new URLSearchParams(location.search);
        query.delete("conversationId");
        query.delete("runId");
        if (value === "hermes") query.set("runtime", "hermes");
        else query.delete("runtime");
        navigate({ pathname: location.pathname, search: query.toString() });
      }}
    />
  );
}
