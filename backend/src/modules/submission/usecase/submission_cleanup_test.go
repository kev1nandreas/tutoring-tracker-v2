package usecase

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/dto"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/entity"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/repository"
)

// recStore records removals and lists a fixed set of keys.
type recStore struct {
	fakeStore
	listed  []string
	removed []string
}

func (s *recStore) Remove(_ context.Context, k string) error {
	s.removed = append(s.removed, k)
	return nil
}
func (s *recStore) ListOlderThan(context.Context, string, time.Time) ([]string, error) {
	return s.listed, nil
}

type usedRepo struct {
	fakeRepo
	used map[string]bool
}

func (r *usedRepo) UsedFileKeys(keys []string) (map[string]bool, error) { return r.used, nil }

func TestSweepOrphansKeepsReferencedFiles(t *testing.T) {
	st := &recStore{listed: []string{
		"meetings/m/submissions/u/used.pdf",
		"meetings/m/submissions/u/orphan.pdf",
		"meetings/m/attachments/other.pdf", // not a submission file: never touched
	}}
	u := &submissionUsecase{repo: &usedRepo{used: map[string]bool{"meetings/m/submissions/u/used.pdf": true}}, store: st, now: time.Now}

	n, err := u.SweepOrphans(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if n != 1 || len(st.removed) != 1 || st.removed[0] != "meetings/m/submissions/u/orphan.pdf" {
		t.Fatalf("want only the orphan removed, got n=%d removed=%v", n, st.removed)
	}
}

func TestFailedSubmitRemovesItsUpload(t *testing.T) {
	past := time.Now().Add(-time.Hour)
	info := repository.MeetingInfo{ID: uuid.New(), HasHomework: true, AllowFile: true, AllowEdit: true, Deadline: &past}
	repo := &fakeRepo{info: info}
	st := &recStore{}
	u := &submissionUsecase{repo: repo, store: st, now: time.Now}
	user := uuid.New()

	key := keyPrefix(info.ID, user) + "a.pdf"
	_, err := u.Submit(context.Background(), info.ID.String(), user, "student", dto.SubmitRequest{File: &dto.SubmittedFile{Key: key, Name: "a.pdf"}})
	if err == nil {
		t.Fatal("want the locked deadline to fail the submit")
	}
	if len(st.removed) != 1 || st.removed[0] != key {
		t.Fatalf("want the uploaded file removed, got %v", st.removed)
	}

	// the file of the current submission is never removed by a failed attempt
	st.removed = nil
	repo.info.Deadline = nil
	repo.subs = []*entity.Submission{{ID: uuid.New(), UserID: user, FileKey: key, Answer: "x"}}
	repo.info.AllowEdit = false
	_, _ = u.Submit(context.Background(), info.ID.String(), user, "student", dto.SubmitRequest{File: &dto.SubmittedFile{Key: key, Name: "a.pdf"}})
	if len(st.removed) != 0 {
		t.Fatalf("current file must stay, got removed %v", st.removed)
	}
}
