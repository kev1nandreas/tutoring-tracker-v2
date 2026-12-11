package usecase

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/google/uuid"
	attachmentDTO "github.com/kev1nandreas/go-rest-api-template/src/modules/attachment/dto"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/dto"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/entity"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/repository"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/objstore"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/pagination"
	"gorm.io/gorm"
)

var (
	ErrMeetingNotFound    = errors.New("meeting not found")
	ErrSubmissionNotFound = errors.New("submission not found")
	ErrForbidden          = errors.New("only the owner can delete this submission")
	ErrGradeForbidden     = errors.New("only a tutor can grade submissions")
	ErrNotAllowed         = errors.New("only students enrolled in this tutorial can submit homework")
	ErrNoHomework         = errors.New("this meeting has no homework")
	ErrLocked             = errors.New("the deadline has passed, submissions are locked")
	ErrEditDisabled       = errors.New("the tutor does not allow changing a submission once it is made")
	ErrGraded             = errors.New("this submission is graded and can no longer be changed; ask your tutor if it needs changes")
	ErrBadRequest         = errors.New("bad request")
	// ErrStorage means the file storage could not be reached or refused the check.
	ErrStorage = errors.New("file storage unavailable")
)

// MaxFileBytes is the largest file a student can submit.
const MaxFileBytes = 50 << 20

// ObjectStore is the file storage (MinIO).
type ObjectStore interface {
	PresignedPost(ctx context.Context, key, contentType string, maxBytes int64) (url string, fields map[string]string, err error)
	StatSize(ctx context.Context, key string) (int64, error)
	PresignedDownload(ctx context.Context, key, filename, contentType string, inline bool) (url string, err error)
	Remove(ctx context.Context, key string) error
	// ListOlderThan lists stored keys under prefix last changed before cutoff.
	ListOlderThan(ctx context.Context, prefix string, cutoff time.Time) ([]string, error)
}

type submissionUsecase struct {
	repo        repository.SubmissionRepository
	store       ObjectStore
	uploadTTL   time.Duration
	downloadTTL time.Duration
	now         func() time.Time // replaced in tests
}

func NewSubmissionUsecase(repo repository.SubmissionRepository, store ObjectStore, uploadTTL, downloadTTL time.Duration) SubmissionUsecase {
	return &submissionUsecase{repo: repo, store: store, uploadTTL: uploadTTL, downloadTTL: downloadTTL, now: time.Now}
}

// keyPrefix is where one student's files for a meeting live. It sits under meetings/<id>/,
// so deleting the meeting removes them with the other files.
func keyPrefix(meetingID, userID uuid.UUID) string {
	return "meetings/" + meetingID.String() + "/submissions/" + userID.String() + "/"
}

func (u *submissionUsecase) existingMeeting(meetingID string) (uuid.UUID, error) {
	id, err := uuid.Parse(meetingID)
	if err != nil {
		return uuid.Nil, ErrMeetingNotFound
	}
	ok, err := u.repo.MeetingExists(id)
	if err != nil {
		return uuid.Nil, err
	}
	if !ok {
		return uuid.Nil, ErrMeetingNotFound
	}
	return id, nil
}

func (u *submissionUsecase) FindByMeetingID(meetingID string, callerID uuid.UUID, role string, params pagination.Params) ([]dto.SubmissionResponse, pagination.Meta, error) {
	id, err := u.existingMeeting(meetingID)
	if err != nil {
		return nil, pagination.Meta{}, err
	}

	var onlyUser *uuid.UUID
	if role == "student" {
		onlyUser = &callerID
	} else if role == "tutor" {
		// a tutor only sees submissions of their own tutorials
		if err := u.ensureTutorOwns(id, callerID); err != nil {
			return nil, pagination.Meta{}, err
		}
	}
	items, meta, err := u.repo.FindByMeetingID(id, onlyUser, params)
	if err != nil {
		return nil, pagination.Meta{}, err
	}

	out := make([]dto.SubmissionResponse, len(items))
	for i, item := range items {
		out[i] = dto.ToSubmissionResponse(item)
	}
	return out, meta, nil
}

// ensureTutorOwns returns ErrMeetingNotFound unless the meeting belongs to a
// tutorial created by callerID (someone else's looks the same as a missing one).
func (u *submissionUsecase) ensureTutorOwns(meetingID, callerID uuid.UUID) error {
	creator, err := u.repo.TutorialCreatorOfMeeting(meetingID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrMeetingNotFound
		}
		return err
	}
	if creator == nil || *creator != callerID {
		return ErrMeetingNotFound
	}
	return nil
}

func (u *submissionUsecase) Grade(id string, callerID uuid.UUID, role string, req dto.GradeSubmissionRequest) (*dto.SubmissionResponse, error) {
	if role != "tutor" && role != "admin" {
		return nil, ErrGradeForbidden
	}

	sid, err := uuid.Parse(id)
	if err != nil {
		return nil, ErrSubmissionNotFound
	}
	submission, err := u.repo.FindByID(sid)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrSubmissionNotFound
		}
		return nil, err
	}

	if role == "tutor" {
		if err := u.ensureTutorOwns(submission.MeetingID, callerID); err != nil {
			return nil, ErrSubmissionNotFound
		}
	}

	now := time.Now()
	submission.Grade = req.Grade
	submission.Feedback = req.Feedback
	submission.GradedAt = &now
	submission.ChangesRequested, submission.ChangesNote = false, ""
	if err := u.repo.Update(submission); err != nil {
		return nil, err
	}

	resp := dto.ToSubmissionResponse(*submission)
	return &resp, nil
}

// openMeeting loads the homework rules and checks that the caller, a student of the
// tutorial, may submit to it right now. It returns the caller's current submission (nil
// when there is none) so the caller can apply the edit rule.
func (u *submissionUsecase) openMeeting(meetingID string, callerID uuid.UUID, role string) (*repository.MeetingInfo, *entity.Submission, error) {
	id, err := uuid.Parse(meetingID)
	if err != nil {
		return nil, nil, ErrMeetingNotFound
	}
	info, err := u.repo.MeetingInfo(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil, ErrMeetingNotFound
		}
		return nil, nil, err
	}
	if role != "student" {
		return nil, nil, ErrNotAllowed
	}
	ok, err := u.repo.IsAcceptedStudent(info.TutorialID, callerID)
	if err != nil {
		return nil, nil, err
	}
	if !ok {
		return nil, nil, ErrMeetingNotFound
	}
	if !info.HasHomework {
		return nil, nil, ErrNoHomework
	}

	existing, err := u.repo.FindByMeetingAndUser(id, callerID)
	if err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil, err
		}
		existing = nil
	}
	if err := u.canChange(info, existing); err != nil {
		return nil, nil, err
	}
	return info, existing, nil
}

// canChange decides whether the student may now create (sub == nil) or change a
// submission. A submission the tutor asked changes for is always open to its student.
// Otherwise: not after the deadline; a graded one is final; and only if the tutor
// allows editing.
func (u *submissionUsecase) canChange(info *repository.MeetingInfo, sub *entity.Submission) error {
	if sub != nil && sub.ChangesRequested {
		return nil
	}
	if u.locked(info) {
		return ErrLocked
	}
	if sub == nil {
		return nil
	}
	if sub.GradedAt != nil {
		return ErrGraded
	}
	if !info.AllowEdit {
		return ErrEditDisabled
	}
	return nil
}

func (u *submissionUsecase) locked(info *repository.MeetingInfo) bool {
	return info.Deadline != nil && u.now().After(*info.Deadline)
}

func (u *submissionUsecase) PrepareUpload(ctx context.Context, meetingID string, callerID uuid.UUID, role string, req dto.UploadTicketRequest) (*dto.UploadTicket, error) {
	info, _, err := u.openMeeting(meetingID, callerID, role)
	if err != nil {
		return nil, err
	}
	if !info.AllowFile {
		return nil, fmt.Errorf("%w: this homework does not take a file", ErrBadRequest)
	}
	contentType, err := attachmentDTO.ContentTypeByName(req.Name)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrBadRequest, err)
	}
	if req.Size > MaxFileBytes {
		return nil, fmt.Errorf("%w: the file can be at most %d MB", ErrBadRequest, MaxFileBytes>>20)
	}

	key := keyPrefix(info.ID, callerID) + uuid.NewString() + attachmentDTO.Ext(req.Name)
	postURL, fields, err := u.store.PresignedPost(ctx, key, contentType, MaxFileBytes)
	if err != nil {
		return nil, err
	}
	return &dto.UploadTicket{
		UploadURL:   postURL,
		Fields:      fields,
		Key:         key,
		ContentType: contentType,
		ExpiresIn:   int(u.uploadTTL.Seconds()),
	}, nil
}

// Submit creates the caller's submission or, when it exists, replaces it.
func (u *submissionUsecase) Submit(ctx context.Context, meetingID string, callerID uuid.UUID, role string, req dto.SubmitRequest) (resp *dto.SubmissionResponse, err error) {
	// a file that was uploaded for this attempt must not stay in storage if it fails, but
	// the file of the current submission is never touched
	defer func() {
		if err == nil || req.File == nil {
			return
		}
		mid, perr := uuid.Parse(meetingID)
		if perr != nil || !strings.HasPrefix(req.File.Key, keyPrefix(mid, callerID)) || strings.Contains(req.File.Key, "..") {
			return
		}
		cur, ferr := u.repo.FindByMeetingAndUser(mid, callerID)
		if ferr != nil && !errors.Is(ferr, gorm.ErrRecordNotFound) {
			return // cannot tell whether it is in use; the sweeper decides later
		}
		if ferr == nil && cur.FileKey == req.File.Key {
			return
		}
		u.removeFile(ctx, req.File.Key)
	}()

	info, existing, err := u.openMeeting(meetingID, callerID, role)
	if err != nil {
		return nil, err
	}

	answer := strings.TrimSpace(req.Answer)
	if answer != "" && !info.AllowText {
		return nil, fmt.Errorf("%w: this homework does not take a text answer", ErrBadRequest)
	}

	// work out the file: a new one, the one already saved, or none
	var file *entity.Submission // only the File* fields are used
	switch {
	case req.File != nil:
		if !info.AllowFile {
			return nil, fmt.Errorf("%w: this homework does not take a file", ErrBadRequest)
		}
		if existing != nil && existing.FileKey == req.File.Key {
			file = existing
			break
		}
		file, err = u.checkUpload(ctx, info.ID, callerID, *req.File)
		if err != nil {
			return nil, err
		}
	case req.KeepFile && existing != nil && existing.FileKey != "" && info.AllowFile:
		file = existing
	}

	if answer == "" && file == nil {
		return nil, fmt.Errorf("%w: add an answer or a file", ErrBadRequest)
	}

	oldKey := ""
	if existing != nil {
		oldKey = existing.FileKey
	}
	sub := existing
	if sub == nil {
		sub = &entity.Submission{MeetingID: info.ID, UserID: callerID}
	}
	sub.Answer = answer
	if file != nil {
		sub.FileKey, sub.FileName, sub.FileContentType, sub.FileSize = file.FileKey, file.FileName, file.FileContentType, file.FileSize
	} else {
		sub.FileKey, sub.FileName, sub.FileContentType, sub.FileSize = "", "", "", 0
	}

	if existing == nil {
		err = u.repo.Create(sub)
	} else {
		// the new version answers the tutor's request
		sub.ChangesRequested, sub.ChangesNote = false, ""
		err = u.repo.Update(sub)
	}
	if err != nil {
		return nil, err
	}

	if oldKey != "" && oldKey != sub.FileKey {
		u.removeFile(ctx, oldKey) // the row no longer points at it
	}
	out := dto.ToSubmissionResponse(*sub)
	return &out, nil
}

// checkUpload makes sure the key is one of this student's own and the file is really in storage.
func (u *submissionUsecase) checkUpload(ctx context.Context, meetingID, userID uuid.UUID, in dto.SubmittedFile) (*entity.Submission, error) {
	if !strings.HasPrefix(in.Key, keyPrefix(meetingID, userID)) || strings.Contains(in.Key, "..") {
		return nil, fmt.Errorf("%w: invalid file key", ErrBadRequest)
	}
	contentType, err := attachmentDTO.ContentTypeByName(in.Key)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrBadRequest, err)
	}
	size, err := objstore.StatWithRetry(ctx, u.store.StatSize, in.Key)
	if err != nil {
		if errors.Is(err, objstore.ErrNotFound) {
			return nil, fmt.Errorf("%w: the file was not uploaded", ErrBadRequest)
		}
		return nil, fmt.Errorf("could not check the file, please try again: %w", ErrStorage)
	}
	if size > MaxFileBytes {
		u.removeFile(ctx, in.Key)
		return nil, fmt.Errorf("%w: the file is too large", ErrBadRequest)
	}
	return &entity.Submission{FileKey: in.Key, FileName: in.Name, FileContentType: contentType, FileSize: size}, nil
}

// Download gives a short-lived link to a submission's file: its owner, the tutor of the
// meeting's tutorial, or an admin.
func (u *submissionUsecase) Download(ctx context.Context, id string, callerID uuid.UUID, role string, wantInline bool) (*dto.DownloadResponse, error) {
	sid, err := uuid.Parse(id)
	if err != nil {
		return nil, ErrSubmissionNotFound
	}
	sub, err := u.repo.FindByID(sid)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrSubmissionNotFound
		}
		return nil, err
	}
	switch role {
	case "admin":
	case "tutor":
		if err := u.ensureTutorOwns(sub.MeetingID, callerID); err != nil {
			return nil, ErrSubmissionNotFound
		}
	default:
		if sub.UserID != callerID {
			return nil, ErrSubmissionNotFound
		}
	}
	if sub.FileKey == "" {
		return nil, ErrSubmissionNotFound
	}

	// older rows were saved as octet-stream; the type is worked out again from the name
	contentType := sub.FileContentType
	if ct, err := attachmentDTO.ContentTypeByName(sub.FileKey); err == nil {
		contentType = ct
	}
	inline := attachmentDTO.CanOpenInline(contentType) // files always open in the browser, never download
	link, err := u.store.PresignedDownload(ctx, sub.FileKey, sub.FileName, contentType, inline)
	if err != nil {
		return nil, err
	}
	return &dto.DownloadResponse{URL: link, Name: sub.FileName, ContentType: contentType, Inline: inline, ExpiresIn: int(u.downloadTTL.Seconds())}, nil
}

// Delete withdraws a submission. Only its owner, and only while the deadline is open and
// the tutor allows changes (otherwise delete-and-redo would get around both).
func (u *submissionUsecase) Delete(ctx context.Context, id string, callerID uuid.UUID) error {
	sid, err := uuid.Parse(id)
	if err != nil {
		return ErrSubmissionNotFound
	}

	submission, err := u.repo.FindByID(sid)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrSubmissionNotFound
		}
		return err
	}

	if submission.UserID != callerID {
		return ErrForbidden
	}
	info, err := u.repo.MeetingInfo(submission.MeetingID)
	if err != nil {
		return err
	}
	if err := u.canChange(info, submission); err != nil {
		return err
	}
	if err := u.repo.Delete(submission); err != nil {
		return err
	}
	if submission.FileKey != "" {
		u.removeFile(ctx, submission.FileKey)
	}
	return nil
}

// RequestChanges asks the student for a new version. It reopens the submission for them
// (even after the deadline or a grade) and clears the old grade, which no longer applies.
func (u *submissionUsecase) RequestChanges(id string, callerID uuid.UUID, role string, req dto.RequestChangesRequest) (*dto.SubmissionResponse, error) {
	if role != "tutor" && role != "admin" {
		return nil, ErrGradeForbidden
	}
	sid, err := uuid.Parse(id)
	if err != nil {
		return nil, ErrSubmissionNotFound
	}
	submission, err := u.repo.FindByID(sid)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrSubmissionNotFound
		}
		return nil, err
	}
	if role == "tutor" {
		if err := u.ensureTutorOwns(submission.MeetingID, callerID); err != nil {
			return nil, ErrSubmissionNotFound
		}
	}

	submission.ChangesRequested = true
	submission.ChangesNote = strings.TrimSpace(req.Note)
	submission.Grade, submission.GradedAt, submission.Feedback = nil, nil, ""
	if err := u.repo.Update(submission); err != nil {
		return nil, err
	}
	resp := dto.ToSubmissionResponse(*submission)
	return &resp, nil
}

// removeFile deletes a stored file. A failure is logged, not returned: the database no
// longer points at the file, and SweepOrphans removes it later.
func (u *submissionUsecase) removeFile(ctx context.Context, key string) {
	if err := u.store.Remove(ctx, key); err != nil {
		log.Printf("submission: could not remove stored file %q (the sweeper will retry): %v", key, err)
	}
}

// orphanAge is how old an unreferenced upload must be before it is removed: well past the
// upload link's lifetime, so a file still being submitted is never taken away.
const orphanAge = time.Hour

// SweepOrphans removes submission files that no submission points at: uploads that were
// never submitted, and deletions that failed. It returns how many it removed.
func (u *submissionUsecase) SweepOrphans(ctx context.Context) (int, error) {
	keys, err := u.store.ListOlderThan(ctx, "meetings/", u.now().Add(-orphanAge))
	if err != nil {
		return 0, err
	}
	var candidates []string
	for _, k := range keys {
		if strings.Contains(k, "/submissions/") {
			candidates = append(candidates, k)
		}
	}

	removed := 0
	const batch = 200
	for i := 0; i < len(candidates); i += batch {
		end := min(i+batch, len(candidates))
		used, err := u.repo.UsedFileKeys(candidates[i:end])
		if err != nil {
			return removed, err
		}
		for _, k := range candidates[i:end] {
			if used[k] {
				continue
			}
			if err := u.store.Remove(ctx, k); err != nil {
				log.Printf("submission sweep: could not remove %q: %v", k, err)
				continue
			}
			removed++
		}
	}
	return removed, nil
}
