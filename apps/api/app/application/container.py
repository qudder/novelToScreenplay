"""应用依赖组合根，集中创建可替换的运行时组件。"""

from app.application.ports import DocumentParser, NarrativeAnalyzer
from app.repositories.document_store import DocumentRecord, document_store
from app.repositories.memory_repository import memory_repository
from app.services import chapter_analysis_service, document_parser
from app.services.workspace_service import WorkspaceService
from app.core.persistence import persistence_layout


class DefaultDocumentParser:
    def extract_text(self, filename: str, content: bytes) -> str:
        return document_parser.extract_text(filename, content)

    def split_into_chapters(self, source_text: str):
        return document_parser.split_into_chapters(source_text)


class DefaultNarrativeAnalyzer:
    async def analyze_chapters(self, *args, **kwargs):
        return await chapter_analysis_service.analyze_chapters(*args, **kwargs)

    def aggregate_chapter_analyses(self, *args, **kwargs):
        return chapter_analysis_service.aggregate_chapter_analyses(*args, **kwargs)

    def has_chapter_analysis_content(self, analysis):
        return chapter_analysis_service.has_chapter_analysis_content(analysis)


def _clean_document_runtime(record) -> int:
    return persistence_layout.delete_document_runtime(record.chapters, record.source_text, record.filename)


def build_workspace_service(
    *,
    parser: DocumentParser | None = None,
    analyzer: NarrativeAnalyzer | None = None,
) -> WorkspaceService:
    return WorkspaceService(
        document_repository=document_store,
        workspace_repository=memory_repository,
        document_parser=parser or DefaultDocumentParser(),
        narrative_analyzer=analyzer or DefaultNarrativeAnalyzer(),
        cache_cleaner=_clean_document_runtime,
        record_factory=DocumentRecord,
    )


workspace_service = build_workspace_service()
