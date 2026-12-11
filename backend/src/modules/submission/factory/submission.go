package factory

import (
	"context"
	"log"
	"time"

	"github.com/kev1nandreas/go-rest-api-template/src/factory"
	attachmentFactory "github.com/kev1nandreas/go-rest-api-template/src/modules/attachment/factory"
	attachmentUsecase "github.com/kev1nandreas/go-rest-api-template/src/modules/attachment/usecase"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/repository"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/usecase"
	"gorm.io/gorm"
)

// store is the file storage with the listing the sweeper needs.
type store struct {
	attachmentUsecase.ObjectStore
	s *factory.Storage
}

func (st store) ListOlderThan(ctx context.Context, prefix string, cutoff time.Time) ([]string, error) {
	return st.s.ListOlderThan(ctx, prefix, cutoff)
}

func NewSubmissionUsecase(db *gorm.DB, storage *factory.Storage) usecase.SubmissionUsecase {
	repo := repository.NewSubmissionPostgresRepository(db)
	return usecase.NewSubmissionUsecase(repo, store{attachmentFactory.NewObjectStore(storage), storage}, storage.UploadExpiry, storage.DownloadExpiry)
}

// StartSweeper removes unreferenced submission files now and then every interval, until ctx ends.
func StartSweeper(ctx context.Context, uc usecase.SubmissionUsecase, interval time.Duration) {
	run := func() {
		n, err := uc.SweepOrphans(ctx)
		if err != nil {
			log.Printf("submission sweep failed: %v", err)
			return
		}
		if n > 0 {
			log.Printf("submission sweep: removed %d unused file(s)", n)
		}
	}
	go func() {
		run()
		t := time.NewTicker(interval)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				run()
			}
		}
	}()
}
