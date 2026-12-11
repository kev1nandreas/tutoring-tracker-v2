package usecase

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/dto"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/entity"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/repository"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/pagination"
	"gorm.io/gorm"
)

type fakeRepo struct {
	info repository.MeetingInfo
	subs []*entity.Submission
}

func (f *fakeRepo) MeetingExists(uuid.UUID) (bool, error) { return true, nil }
func (f *fakeRepo) FindByMeetingID(uuid.UUID, *uuid.UUID, pagination.Params) ([]entity.Submission, pagination.Meta, error) {
	return nil, pagination.Meta{}, nil
}
func (f *fakeRepo) TutorialCreatorOfMeeting(uuid.UUID) (*uuid.UUID, error) { return nil, nil }
func (f *fakeRepo) MeetingInfo(uuid.UUID) (*repository.MeetingInfo, error) {
	i := f.info
	return &i, nil
}
func (f *fakeRepo) IsAcceptedStudent(_, _ uuid.UUID) (bool, error) { return true, nil }
func (f *fakeRepo) FindByMeetingAndUser(_, userID uuid.UUID) (*entity.Submission, error) {
	for _, s := range f.subs {
		if s.UserID == userID {
			return s, nil
		}
	}
	return nil, gorm.ErrRecordNotFound
}
func (f *fakeRepo) FindByID(id uuid.UUID) (*entity.Submission, error) {
	for _, s := range f.subs {
		if s.ID == id {
			return s, nil
		}
	}
	return nil, gorm.ErrRecordNotFound
}
func (f *fakeRepo) UsedFileKeys([]string) (map[string]bool, error) { return map[string]bool{}, nil }
func (f *fakeRepo) Update(*entity.Submission) error                { return nil }
func (f *fakeRepo) Create(s *entity.Submission) error {
	s.ID = uuid.New()
	f.subs = append(f.subs, s)
	return nil
}
func (f *fakeRepo) Delete(*entity.Submission) error { f.subs = nil; return nil }

type fakeStore struct{}

func (fakeStore) PresignedPost(context.Context, string, string, int64) (string, map[string]string, error) {
	return "http://x", nil, nil
}
func (fakeStore) StatSize(context.Context, string) (int64, error) { return 10, nil }
func (fakeStore) PresignedDownload(context.Context, string, string, string, bool) (string, error) {
	return "http://x", nil
}
func (fakeStore) Remove(context.Context, string) error { return nil }
func (fakeStore) ListOlderThan(context.Context, string, time.Time) ([]string, error) {
	return nil, nil
}

func newTestUsecase(info repository.MeetingInfo) (*submissionUsecase, *fakeRepo, uuid.UUID) {
	info.ID = uuid.New()
	info.HasHomework = true
	repo := &fakeRepo{info: info}
	return &submissionUsecase{repo: repo, store: fakeStore{}, now: time.Now}, repo, uuid.New()
}

func submit(u *submissionUsecase, repo *fakeRepo, user uuid.UUID, req dto.SubmitRequest) error {
	_, err := u.Submit(context.Background(), repo.info.ID.String(), user, "student", req)
	return err
}

func TestSubmitRules(t *testing.T) {
	past := time.Now().Add(-time.Hour)
	future := time.Now().Add(time.Hour)

	t.Run("locked after the deadline", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: true, Deadline: &past})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "x"}); !errors.Is(err, ErrLocked) {
			t.Fatalf("want ErrLocked, got %v", err)
		}
	})

	t.Run("open before the deadline", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: true, Deadline: &future})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "x"}); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("text refused when only a file is allowed", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowFile: true, AllowEdit: true})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "x"}); !errors.Is(err, ErrBadRequest) {
			t.Fatalf("want ErrBadRequest, got %v", err)
		}
	})

	t.Run("file refused when only text is allowed", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: true})
		f := &dto.SubmittedFile{Key: "k", Name: "a.pdf"}
		if err := submit(u, repo, user, dto.SubmitRequest{File: f}); !errors.Is(err, ErrBadRequest) {
			t.Fatalf("want ErrBadRequest, got %v", err)
		}
	})

	t.Run("empty submission refused", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: true})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "  "}); !errors.Is(err, ErrBadRequest) {
			t.Fatalf("want ErrBadRequest, got %v", err)
		}
	})

	t.Run("second submit replaces the first when editing is allowed", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: true})
		_ = submit(u, repo, user, dto.SubmitRequest{Answer: "one"})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "two"}); err != nil {
			t.Fatal(err)
		}
		if len(repo.subs) != 1 || repo.subs[0].Answer != "two" {
			t.Fatalf("want one submission with answer two, got %+v", repo.subs)
		}
	})

	t.Run("second submit and delete refused when editing is off", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: false})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "one"}); err != nil {
			t.Fatal(err)
		}
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "two"}); !errors.Is(err, ErrEditDisabled) {
			t.Fatalf("want ErrEditDisabled, got %v", err)
		}
		if err := u.Delete(context.Background(), repo.subs[0].ID.String(), user); !errors.Is(err, ErrEditDisabled) {
			t.Fatalf("delete: want ErrEditDisabled, got %v", err)
		}
	})

	t.Run("graded submission is final, until the tutor asks for changes", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: true})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "one"}); err != nil {
			t.Fatal(err)
		}
		now := time.Now()
		repo.subs[0].GradedAt = &now
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "two"}); !errors.Is(err, ErrGraded) {
			t.Fatalf("want ErrGraded, got %v", err)
		}
		if err := u.Delete(context.Background(), repo.subs[0].ID.String(), user); !errors.Is(err, ErrGraded) {
			t.Fatalf("delete: want ErrGraded, got %v", err)
		}

		if _, err := u.RequestChanges(repo.subs[0].ID.String(), uuid.New(), "admin", dto.RequestChangesRequest{Note: "show your steps"}); err != nil {
			t.Fatal(err)
		}
		if repo.subs[0].GradedAt != nil || !repo.subs[0].ChangesRequested {
			t.Fatalf("want grade cleared and changes requested, got %+v", repo.subs[0])
		}
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "two"}); err != nil {
			t.Fatalf("resubmit after request: %v", err)
		}
		if repo.subs[0].ChangesRequested || repo.subs[0].Answer != "two" {
			t.Fatalf("want request cleared and answer replaced, got %+v", repo.subs[0])
		}
	})

	t.Run("requested changes reopen a submission after the deadline", func(t *testing.T) {
		u, repo, user := newTestUsecase(repository.MeetingInfo{AllowText: true, AllowEdit: false, Deadline: &past})
		repo.subs = append(repo.subs, &entity.Submission{ID: uuid.New(), UserID: user, Answer: "one", ChangesRequested: true})
		if err := submit(u, repo, user, dto.SubmitRequest{Answer: "two"}); err != nil {
			t.Fatalf("want open, got %v", err)
		}
	})
}
