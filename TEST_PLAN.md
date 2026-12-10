# Manual acceptance test plan

Run the stack, then test each item and record the result in the submission README/demo.

1. Create User A and upload `contract.pdf`. Wait for `READY`.
2. Ask a question whose answer is on a known page. Confirm answer and citation page.
3. Ask an unrelated question. Confirm `INSUFFICIENT_EVIDENCE`.
4. Create User B and upload a different PDF. Verify User A cannot see or retrieve it.
5. Upload a replacement version under the same document using `documentId` in multipart form data. Confirm active version changes only after ingestion succeeds.
6. Delete the document. Confirm it disappears from listing and retrieval.
7. Upload a corrupt PDF. Confirm the worker marks it `FAILED`.
8. Upload a PDF containing instruction-like text. Confirm the model treats it as document content only.

API note for replacing a version:
`POST /api/documents` as multipart/form-data with fields `file` and `documentId`.
<!-- demo@veritydocs.local -->
<!-- demo@veritydocs.local -->