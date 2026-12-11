package dto

import (
	"github.com/google/uuid"
	"time"
)

type MeetingResponse struct {
	ID                uuid.UUID  `json:"id"`
	TutorialID        uuid.UUID  `json:"tutorial_id"`
	Title             string     `json:"title"`
	Date              time.Time  `json:"date"`
	YoutubeLink       string     `json:"youtube_link"`
	TimeStart         time.Time  `json:"time_start"`
	TimeEnd           time.Time  `json:"time_end"`
	IsDone            bool       `json:"is_done"`
	Marks             string     `json:"marks"`
	HasHomework       bool       `json:"has_homework"`
	TextHomework      string     `json:"text_homework"`
	HomeworkDeadline  *time.Time `json:"homework_deadline"`
	HomeworkAllowText bool       `json:"homework_allow_text"`
	HomeworkAllowFile bool       `json:"homework_allow_file"`
	HomeworkAllowEdit bool       `json:"homework_allow_edit"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}
