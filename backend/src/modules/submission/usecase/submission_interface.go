package usecase

import (
	"context"

	"github.com/google/uuid"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/dto"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/pagination"
)

type SubmissionUsecase interface {
	// FindByMeetingID lists a meeting's submissions. A student only gets their own.
	FindByMeetingID(meetingID string, callerID uuid.UUID, role string, params pagination.Params) ([]dto.SubmissionResponse, pagination.Meta, error)
	// PrepareUpload gives a ticket to upload the one file of a submission (students only).
	PrepareUpload(ctx context.Context, meetingID string, callerID uuid.UUID, role string, req dto.UploadTicketRequest) (*dto.UploadTicket, error)
	// Submit creates the student's submission, or replaces it if the tutor allows editing.
	// It fails once the meeting's deadline has passed.
	Submit(ctx context.Context, meetingID string, callerID uuid.UUID, role string, req dto.SubmitRequest) (*dto.SubmissionResponse, error)
	// Download links to a submission's file: its owner, the meeting's tutor, or an admin.
	Download(ctx context.Context, id string, callerID uuid.UUID, role string, wantInline bool) (*dto.DownloadResponse, error)
	// Grade sets the grade and feedback. Only the tutor of the meeting's tutorial (or an admin).
	Grade(id string, callerID uuid.UUID, role string, req dto.GradeSubmissionRequest) (*dto.SubmissionResponse, error)
	// RequestChanges asks the student for a new version and reopens the submission. Tutor of the meeting or admin.
	RequestChanges(id string, callerID uuid.UUID, role string, req dto.RequestChangesRequest) (*dto.SubmissionResponse, error)
	// SweepOrphans removes stored submission files that no submission points at (never
	// submitted, or whose deletion failed). Returns how many it removed.
	SweepOrphans(ctx context.Context) (int, error)
	// Delete removes a submission; only the user who made it, while it is still open and editable.
	Delete(ctx context.Context, id string, callerID uuid.UUID) error
}
