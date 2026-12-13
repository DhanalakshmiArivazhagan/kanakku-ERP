package com.kanaku.erp.document;

import com.kanaku.erp.document.DocumentService.DocumentRequest;
import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.entity.AttachmentEntity;
import com.kanaku.erp.entity.VesselDocumentEntity;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
public class DocumentController {

    private final DocumentService docService;

    public DocumentController(DocumentService docService) {
        this.docService = docService;
    }

    @GetMapping("/vessels/{vesselId}/documents")
    public ApiResponse<List<VesselDocumentEntity>> list(@PathVariable Long vesselId) {
        return ApiResponse.ok(docService.listDocuments(vesselId));
    }

    @PostMapping("/vessels/{vesselId}/documents")
    public ApiResponse<VesselDocumentEntity> create(@PathVariable Long vesselId, @Valid @RequestBody DocumentRequest req) {
        return ApiResponse.ok(docService.createDocument(vesselId, req));
    }

    @GetMapping("/documents/expiring")
    public ApiResponse<List<VesselDocumentEntity>> expiring(@RequestParam(defaultValue = "30") int days) {
        return ApiResponse.ok(docService.listExpiringSoon(days));
    }

    @DeleteMapping("/documents/{docId}")
    public ApiResponse<Map<String, Object>> delete(@PathVariable Long docId) {
        docService.deleteDocument(docId);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @GetMapping("/documents/{docId}/attachments")
    public ApiResponse<List<AttachmentEntity>> listAttachments(@PathVariable Long docId) {
        return ApiResponse.ok(docService.listDocumentAttachments(docId));
    }

    @PostMapping("/documents/{docId}/attachments")
    public ApiResponse<AttachmentEntity> uploadAttachment(@PathVariable Long docId, @RequestParam("file") MultipartFile file) {
        return ApiResponse.ok(docService.uploadDocumentAttachment(docId, file));
    }

    @GetMapping("/attachments/{attachmentId}/download")
    public ResponseEntity<byte[]> download(@PathVariable Long attachmentId) {
        AttachmentEntity[] meta = new AttachmentEntity[1];
        byte[] bytes = docService.loadAttachmentBytes(attachmentId, meta);
        AttachmentEntity att = meta[0];
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + att.getOriginalName().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(att.getMimeType()))
                .body(bytes);
    }
}
