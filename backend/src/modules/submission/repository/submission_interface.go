package repository

import (
	"time"

	"github.com/google/uuid"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/entity"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/pagination"
)

// MeetingInfo is a meeting with its homework rules.
type MeetingInfo struct {
	ID          uuid.UUID
	TutorialID  uuid.UUID
	CreatedBy   *uuid.UUID // tutorials.created_by
	HasHomework bool
	AllowText   bool
	AllowFile   bool
	AllowEdit   bool
	Deadline    *time.Time
}

type SubmissionRepository interface {
	MeetingExists(meetingID uuid.UUID) (bool, error)
	// FindByMeetingID lists submissions of a meeting; a non-nil userID limits it to that user's.
	FindByMeetingID(meetingID uuid.UUID, userID *uuid.UUID, params pagination.Params) ([]entity.Submission, pagination.Meta, error)
	// TutorialCreatorOfMeeting returns tutorials.created_by for the meeting (nil when unset); gorm.ErrRecordNotFound if the meeting is missing.
	TutorialCreatorOfMeeting(meetingID uuid.UUID) (*uuid.UUID, error)
	// MeetingInfo returns what is needed to decide whether a student may submit.
	MeetingInfo(meetingID uuid.UUID) (*MeetingInfo, error)
	IsAcceptedStudent(tutorialID, userID uuid.UUID) (bool, error)
	// FindByMeetingAndUser returns the user's submission, or gorm.ErrRecordNotFound.
	FindByMeetingAndUser(meetingID, userID uuid.UUID) (*entity.Submission, error)
	// UsedFileKeys returns those of keys that a submission still points at.
	UsedFileKeys(keys []string) (map[string]bool, error)
	FindByID(id uuid.UUID) (*entity.Submission, error)
	Update(submission *entity.Submission) error
	Create(submission *entity.Submission) error
	Delete(submission *entity.Submission) error
}
