package entity

import (
	"time"

	"github.com/google/uuid"
	meetingEntity "github.com/kev1nandreas/go-rest-api-template/src/modules/meeting/entity"
	userEntity "github.com/kev1nandreas/go-rest-api-template/src/modules/user/entity"
)

type Submission struct {
	ID        uuid.UUID             `json:"id" gorm:"type:uuid;default:uuid_generate_v4();primaryKey"`
	MeetingID uuid.UUID             `json:"meeting_id" gorm:"type:uuid;not null;index:idx_submission_meeting_user"`
	Meeting   meetingEntity.Meeting `json:"-" gorm:"foreignKey:MeetingID;constraint:OnDelete:CASCADE"`
	UserID    uuid.UUID             `json:"user_id" gorm:"type:uuid;not null;index:idx_submission_meeting_user"`
	User      userEntity.User       `json:"-" gorm:"foreignKey:UserID"`
	Answer    string                `json:"answer" gorm:"type:text"`
	// Files holds links typed in by students before file upload existed.
	Files string `json:"files" gorm:"size:255"`
	// The one uploaded file, if any. FileKey is the MinIO object key and never leaves the server.
	FileKey         string `json:"-" gorm:"size:255"`
	FileName        string `json:"file_name" gorm:"size:100"`
	FileContentType string `json:"file_content_type" gorm:"size:100"`
	FileSize        int64  `json:"file_size" gorm:"default:0"`
	// Set by the tutor: 0-100, nil until graded.
	Grade    *int       `json:"grade" gorm:"type:smallint"`
	Feedback string     `json:"feedback" gorm:"size:500"`
	GradedAt *time.Time `json:"graded_at"`
	// ChangesRequested: the tutor asked for a new version. It reopens a graded or locked
	// submission for its student until they send it again.
	ChangesRequested bool      `json:"changes_requested" gorm:"not null;default:false"`
	ChangesNote      string    `json:"changes_note" gorm:"size:500"`
	CreatedAt        time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt        time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}
