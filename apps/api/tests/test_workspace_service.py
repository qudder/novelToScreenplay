import asyncio
import unittest

from app.domain.models import Chapter, ChapterAnalysis, Workspace
from app.repositories.document_store import DocumentRecord
from app.services.workspace_service import WorkspaceService


class FakeRepository:
    def __init__(self) -> None:
        self.records: dict[str, DocumentRecord] = {}

    def create(self, filename: str, source_text: str, chapters: list[Chapter]) -> DocumentRecord:
        record = DocumentRecord("doc-test", filename, source_text, chapters)
        self.records[record.id] = record
        return record

    def get(self, document_id: str):
        return self.records.get(document_id)

    def list(self):
        return list(self.records.values())

    def upsert(self, record: DocumentRecord):
        self.records[record.id] = record
        return record

    def save(self, record: DocumentRecord) -> None:
        self.records[record.id] = record

    def delete(self, document_id: str):
        return self.records.pop(document_id, None)


class FakeParser:
    def extract_text(self, filename: str, content: bytes) -> str:
        return content.decode("utf-8")

    def split_into_chapters(self, source_text: str) -> list[Chapter]:
        return [Chapter(id="ch-1", title="第一章", summary=source_text, word_count=len(source_text), conflict="", character_ids=[])]


class FakeAnalyzer:
    async def analyze_chapters(self, chapters, source_text, **kwargs):
        chapter = chapters[0]
        return type(
            "FakeAggregate",
            (),
            {
                "characters": [],
                "locations": [],
                "environments": [],
                "shot_plans": [],
                "time_markers": [],
                "events": [],
                "relationships": [],
                "conflicts": [],
                "dialogues": [],
                "actions": [],
                "motivations": [],
                "causal_links": [],
                "scenes": [],
                "narrative_blocks": [],
                "sub_scenes": [],
                "chapter_analyses": [ChapterAnalysis(chapter_id=chapter.id)],
            },
        )()

    def aggregate_chapter_analyses(self, chapters, chapter_analyses):
        return self.analyze_chapters(chapters, "")

    def has_chapter_analysis_content(self, analysis):
        return bool(analysis.characters or analysis.events or analysis.relationships or analysis.scene_candidates)


class FakeWorkspaceRepository:
    def get_workspace(self):
        return Workspace(chapters=[], characters=[], relationships=[], events=[], scenes=[])


class WorkspaceServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        self.repository = FakeRepository()
        self.service = WorkspaceService(
            document_repository=self.repository,
            workspace_repository=FakeWorkspaceRepository(),
            document_parser=FakeParser(),
            narrative_analyzer=FakeAnalyzer(),
            cache_cleaner=lambda record: 0,
            record_factory=DocumentRecord,
        )

    def test_import_uses_injected_parser_and_repository(self) -> None:
        result = asyncio.run(self.service.import_document("故事.txt", "第一章\n正文".encode("utf-8")))

        self.assertEqual(result.document_id, "doc-test")
        self.assertEqual(result.filename, "故事.txt")
        self.assertEqual(result.chapters[0].id, "ch-1")
        self.assertIn("doc-test", self.repository.records)

    def test_analysis_uses_injected_analyzer(self) -> None:
        asyncio.run(self.service.import_document("故事.txt", "正文".encode("utf-8")))
        self.assertIsNotNone(self.service.start_analysis("doc-test"))
        asyncio.run(self.service.run_analysis("doc-test"))

        self.assertEqual(self.repository.records["doc-test"].analysis.status, "completed")
        self.assertEqual(self.repository.records["doc-test"].analysis.empty_chapter_ids, ["ch-1"])


if __name__ == "__main__":
    unittest.main()
