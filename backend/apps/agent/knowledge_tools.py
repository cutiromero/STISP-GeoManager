"""Bounded, source-labelled knowledge retrieval for the data agent."""

import json

from django.core.exceptions import PermissionDenied, ValidationError

MAX_BYTES = 24000


def search_knowledge(run, user, query, *, allow_documents=True):
    from .selections import knowledge_domains, require_knowledge

    require_knowledge(run)
    return search_sources(
        user,
        query,
        domains=knowledge_domains(run, query),
        evidence_count=len(run.evidence),
        allow_documents=allow_documents,
        include_guidance=True,
    )


def search_sources(
    user, query, *, domains, evidence_count, allow_documents, include_guidance=False
):
    from apps.knowledge.library import search_documents, visible_documents
    from apps.knowledge.services import search_entries, visible_entries
    from apps.knowledge.weknora_client import WeKnoraError

    structured = search_entries(user, query, limit=8, domains=domains)
    document_search = {"items": [], "available": False, "detail": "文档正文读取未开启"}
    if allow_documents:
        try:
            document_search = search_documents(user, query, limit=6, domains=domains)
        except WeKnoraError as exc:
            document_search = {"items": [], "available": False, "detail": str(exc)}
    references = {(e["id"], e["revision"]) for e in structured["items"]}
    if references and not references <= set(
        visible_entries(user, domains=domains)
        .filter(pk__in=[identity for identity, _ in references])
        .values_list("id", "revision")
    ):
        raise PermissionDenied("知识依据或分区已变化，请重新检索")
    result = {
        "items": [],
        "domains": domains,
        "documents": [],
        "documentSearch": {
            "available": bool(document_search["available"]),
            "detail": document_search["detail"],
        },
        "truncated": False,
    }
    if include_guidance:
        result["citationGuide"] = (
            "只使用各条目的citation引用；id/documentId是存储标识，不是证据编号。"
        )
        result["retrievalGuide"] = (
            "documents是当前项目的候选原文片段，按内容确认是否能回答问题。"
            "无关片段按未命中处理。通用概念照常解释。"
            "具体地层的时代、岩性和分布以相关辞书或文献核实，未命中时可以说明地层单位的含义。"
            "需要更多原文时用read_knowledge_document(documentId,offset,limit)，"
            "documentId属于知识库。"
        )
    pairs = []

    def add(item, collection, limit):
        number = evidence_count + len(pairs) + 1
        item = {**item, "evidenceId": number, "citation": f"[证据 {number}]"}
        result[collection].append(item)
        if len(json.dumps(result, ensure_ascii=False).encode()) > limit:
            result[collection].pop()
            result["truncated"] = True
            return
        pairs.append((None, {collection: [item]}))

    # Reserve half of the bounded model result for document passages when present.
    structured_limit = MAX_BYTES // 2 if document_search["items"] else MAX_BYTES
    for entry in structured["items"]:
        add(entry, "items", structured_limit)
    documents = {
        doc.id: doc
        for doc in visible_documents(user, domains).filter(
            pk__in=[item["documentId"] for item in document_search["items"]]
        )
    }
    for hit in document_search["items"]:
        doc = documents.get(hit["documentId"])
        if doc is None:
            raise PermissionDenied("知识资料访问权限已变化，请重新检索")
        add(
            {
                **hit,
                "content": hit["content"][:1400],
                "excerptTruncated": len(hit["content"]) > 1400,
                "documentSha256": doc.sha256,
                "sourceKind": "document_excerpt",
            },
            "documents",
            MAX_BYTES,
        )
    # An empty or unavailable search is itself evidence, not a fabricated source.
    return result, pairs or [(None, result)]


def read_knowledge_document(run, user, args):
    from .selections import knowledge_domains, require_knowledge

    require_knowledge(run)
    return read_source(
        user, args, domains=knowledge_domains(run), evidence_count=len(run.evidence)
    )


def read_source(user, args, *, domains, evidence_count):
    from apps.knowledge.library import read_document
    from apps.knowledge.weknora_client import WeKnoraError

    try:
        result = read_document(
            user,
            args.get("documentId"),
            offset=args.get("offset", 0),
            limit=args.get("limit", 8000),
            domains=domains,
        )
    except WeKnoraError as exc:
        if exc.status in {403, 404}:
            raise PermissionDenied(str(exc)) from exc
        raise ValidationError(str(exc)) from exc
    check_document_evidence(
        user, [(result["documentId"], result["documentSha256"])], domains=domains
    )
    number = evidence_count + 1
    item = {
        **result,
        "sourceKind": "document_excerpt",
        "evidenceId": number,
        "citation": f"[证据 {number}]",
    }
    response = {"documents": [item]}
    return response, [(None, response)]


def check_knowledge_evidence(
    user, knowledge_refs, document_refs, domains=None, *, history=False
):
    if knowledge_refs:
        from apps.knowledge.services import visible_entries

        visible = set(
            visible_entries(user, domains=domains)
            .filter(pk__in=[identity for identity, _ in knowledge_refs])
            .values_list("id", "revision")
        )
        if not (
            {identity for identity, _ in knowledge_refs}
            <= {identity for identity, _ in visible}
            if history
            else knowledge_refs <= visible
        ):
            raise PermissionDenied("知识依据已更新或访问权限已变化，请重新检索")
    if document_refs:
        check_document_evidence(user, document_refs, domains=domains, history=history)


def check_document_evidence(user, document_refs, domains=None, *, history=False):
    from apps.knowledge.library import visible_documents

    expected = set(document_refs)
    if not expected:
        return
    actual = set(
        visible_documents(user, domains)
        .filter(pk__in=[identity for identity, _ in expected])
        .exclude(status__in=["failed", "cancelled"])
        .values_list("id", "sha256")
    )
    if not (
        {identity for identity, _ in expected} <= {identity for identity, _ in actual}
        if history
        else expected <= actual
    ):
        raise PermissionDenied("知识资料已更新或访问权限已变化，请重新检索")
