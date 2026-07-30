from collections.abc import Callable
from typing import Any, Protocol

from app.domain.models import AnalysisResult, Chapter, Workspace


class DocumentRepository(Protocol):
    """文档工作流所需的最小仓储接口。"""

    def create(self, filename: str, source_text: str, chapters: list[Chapter]) -> Any: ...

    def get(self, document_id: str) -> Any | None: ...

    def list(self) -> list[Any]: ...

    def upsert(self, record: Any) -> Any: ...

    def save(self, record: Any) -> None: ...

    def delete(self, document_id: str) -> Any | None: ...


class WorkspaceRepository(Protocol):
    def get_workspace(self) -> Workspace: ...


class DocumentParser(Protocol):
    def extract_text(self, filename: str, content: bytes) -> str: ...

    def split_into_chapters(self, source_text: str) -> list[Chapter]: ...


class NarrativeAnalyzer(Protocol):
    async def analyze_chapters(
        self,
        chapters: list[Chapter],
        source_text: str,
        *,
        filename: str,
        force_refresh: bool = False,
        model_profile_id: str = "",
    ) -> Any: ...

    def aggregate_chapter_analyses(self, chapters: list[Chapter], chapter_analyses: list[Any]) -> Any: ...

    def has_chapter_analysis_content(self, analysis: Any) -> bool: ...


CacheCleaner = Callable[[Any], int]
DocumentRecordFactory = Callable[[str, str, str, list[Chapter]], Any]
