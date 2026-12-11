package usecase

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/kev1nandreas/go-rest-api-template/config"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/meeting/dto"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/meeting/entity"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/meeting/repository"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/datetime"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/pagination"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/scheduleimport"
)

// FileCleaner removes the stored files of meetings that were deleted.
type FileCleaner interface {
	RemoveMeetingFiles(ctx context.Context, meetingIDs []uuid.UUID)
}

type meetingUsecase struct {
	repo  repository.MeetingRepository
	loc   *time.Location
	files FileCleaner
}

func NewMeetingUsecase(repo repository.MeetingRepository, files FileCleaner) MeetingUsecase {
	loc, err := time.LoadLocation(config.GetEnvString("APP_TIMEZONE", "Asia/Jakarta"))
	if err != nil {
		loc = time.UTC
	}
	return &meetingUsecase{repo: repo, loc: loc, files: files}
}

func (u *meetingUsecase) FindAll(params pagination.Params) ([]entity.Meeting, pagination.Meta, error) {
	return u.repo.FindAll(params)
}

func (u *meetingUsecase) FindByTutorialID(tutorialID string, params pagination.Params) ([]entity.Meeting, pagination.Meta, error) {
	return u.repo.FindByTutorialID(tutorialID, params)
}

func (u *meetingUsecase) FindByID(id string) (*entity.Meeting, error) {
	return u.repo.FindByID(id)
}

// ErrInvalidDeadline is returned when the homework deadline is not an RFC 3339 timestamp.
var ErrInvalidDeadline = errors.New("homework deadline must be an RFC 3339 timestamp, like 2026-01-31T23:59:00+07:00")

// parseDeadline reads an RFC 3339 timestamp; empty means no deadline.
func parseDeadline(s string) (*time.Time, error) {
	if s == "" {
		return nil, nil
	}
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		return nil, ErrInvalidDeadline
	}
	return &t, nil
}

func boolOr(p *bool, def bool) bool {
	if p == nil {
		return def
	}
	return *p
}

// ErrInvalidTimeRange is returned when a meeting does not end after it starts.
var ErrInvalidTimeRange = errors.New("end time must be after the start time")

func (u *meetingUsecase) IsAcceptedStudent(tutorialID string, userID uuid.UUID) (bool, error) {
	return u.repo.IsAcceptedStudent(tutorialID, userID)
}

func (u *meetingUsecase) TutorialCreator(tutorialID string) (*uuid.UUID, error) {
	return u.repo.TutorialCreator(tutorialID)
}

func (u *meetingUsecase) Create(req dto.CreateMeetingRequest) (*entity.Meeting, error) {
	if req.TimeEnd.Minutes() <= req.TimeStart.Minutes() {
		return nil, ErrInvalidTimeRange
	}

	meeting := &entity.Meeting{
		TutorialID:   req.TutorialID,
		Title:        req.Title,
		Date:         req.Date.Time,
		YoutubeLink:  req.YoutubeLink,
		TimeStart:    req.TimeStart.On(req.Date.Time, u.loc),
		TimeEnd:      req.TimeEnd.On(req.Date.Time, u.loc),
		IsDone:       req.IsDone,
		Marks:        req.Marks,
		HasHomework:  req.HasHomework,
		TextHomework: req.TextHomework,

		HomeworkAllowText: boolOr(req.HomeworkAllowText, true),
		HomeworkAllowFile: boolOr(req.HomeworkAllowFile, false),
		HomeworkAllowEdit: boolOr(req.HomeworkAllowEdit, true),
	}
	deadline, err := parseDeadline(req.HomeworkDeadline)
	if err != nil {
		return nil, err
	}
	meeting.HomeworkDeadline = deadline

	if err := u.repo.Create(meeting); err != nil {
		return nil, err
	}
	// gorm swaps a false value for the column default (true) on insert; save again to keep it
	wantText, wantEdit := boolOr(req.HomeworkAllowText, true), boolOr(req.HomeworkAllowEdit, true)
	if !wantText || !wantEdit {
		meeting.HomeworkAllowText = wantText
		meeting.HomeworkAllowEdit = wantEdit
		if err := u.repo.Update(meeting); err != nil {
			return nil, err
		}
	}

	return meeting, nil
}

func (u *meetingUsecase) ImportSchedule(tutorialID uuid.UUID, rows []scheduleimport.Row) (int, []scheduleimport.RowError, error) {
	existing, err := u.repo.AllOfTutorial(tutorialID.String())
	if err != nil {
		return 0, nil, err
	}
	taken := make(map[string]bool, len(existing))
	for _, m := range existing {
		taken[slotKey(m.Date, datetime.ClockOf(m.TimeStart, u.loc))] = true
	}

	var errs []scheduleimport.RowError
	meetings := make([]entity.Meeting, 0, len(rows))
	for _, r := range rows {
		if taken[slotKey(r.Date, r.Start)] {
			errs = append(errs, scheduleimport.RowError{Line: r.Line, Message: "a meeting already exists at this date and start time"})
			continue
		}
		meetings = append(meetings, entity.Meeting{
			TutorialID: tutorialID,
			Title:      r.Title,
			Date:       r.Date,
			TimeStart:  r.Start.On(r.Date, u.loc),
			TimeEnd:    r.End.On(r.Date, u.loc),
		})
	}
	if len(errs) > 0 {
		return 0, errs, nil
	}

	if err := u.repo.CreateMany(meetings); err != nil {
		return 0, nil, err
	}
	return len(meetings), nil, nil
}

func slotKey(date time.Time, start datetime.Clock) string {
	return date.Format("2006-01-02") + " " + fmt.Sprintf("%02d:%02d", start.Hour, start.Minute)
}

func (u *meetingUsecase) Update(id string, req dto.UpdateMeetingRequest) (*entity.Meeting, error) {
	meeting, err := u.repo.FindByID(id)
	if err != nil {
		return nil, err
	}

	if req.Title != nil {
		meeting.Title = *req.Title
	}
	if req.YoutubeLink != nil {
		meeting.YoutubeLink = *req.YoutubeLink
	}
	if req.IsDone != nil {
		meeting.IsDone = *req.IsDone
	}
	if req.Marks != nil {
		meeting.Marks = *req.Marks
	}
	if req.HasHomework != nil {
		meeting.HasHomework = *req.HasHomework
	}
	if req.TextHomework != nil {
		meeting.TextHomework = *req.TextHomework
	}
	if req.HomeworkDeadline != nil {
		deadline, err := parseDeadline(*req.HomeworkDeadline)
		if err != nil {
			return nil, err
		}
		meeting.HomeworkDeadline = deadline
	}
	if req.HomeworkAllowText != nil {
		meeting.HomeworkAllowText = *req.HomeworkAllowText
	}
	if req.HomeworkAllowFile != nil {
		meeting.HomeworkAllowFile = *req.HomeworkAllowFile
	}
	if req.HomeworkAllowEdit != nil {
		meeting.HomeworkAllowEdit = *req.HomeworkAllowEdit
	}

	// date and times are stored together: rebuild all three from the final values
	if req.Date != nil || req.TimeStart != nil || req.TimeEnd != nil {
		date := meeting.Date
		if req.Date != nil {
			date = req.Date.Time
		}
		start := datetime.ClockOf(meeting.TimeStart, u.loc)
		if req.TimeStart != nil {
			start = *req.TimeStart
		}
		end := datetime.ClockOf(meeting.TimeEnd, u.loc)
		if req.TimeEnd != nil {
			end = *req.TimeEnd
		}
		if end.Minutes() <= start.Minutes() {
			return nil, ErrInvalidTimeRange
		}

		meeting.Date = date
		meeting.TimeStart = start.On(date, u.loc)
		meeting.TimeEnd = end.On(date, u.loc)
	}

	if err := u.repo.Update(meeting); err != nil {
		return nil, err
	}

	return meeting, nil
}

func (u *meetingUsecase) Delete(id string) error {
	meeting, err := u.repo.FindByID(id)
	if err != nil {
		return err
	}

	// the database removes its attachments and submissions; sweep the stored files after
	if err := u.repo.Delete(meeting); err != nil {
		return err
	}
	u.files.RemoveMeetingFiles(context.Background(), []uuid.UUID{meeting.ID})
	return nil
}
