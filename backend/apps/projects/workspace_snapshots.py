"""Canonical workspace groups contain layout and child layers."""


def normalize_workspace_snapshot(snapshot):
    groups = snapshot.get("groups") if isinstance(snapshot, dict) else None
    if not isinstance(groups, list):
        return snapshot

    normalized = []
    changed = False
    for group in groups:
        if (
            isinstance(group, dict)
            and isinstance(group.get("children"), list)
            and "layerType" not in group
            and "sourceResource" in group
        ):
            # Older clients copied or fabricated a resource for the container.
            group = {
                key: value for key, value in group.items() if key != "sourceResource"
            }
            changed = True
        normalized.append(group)
    return {**snapshot, "groups": normalized} if changed else snapshot
