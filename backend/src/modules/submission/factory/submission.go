package factory

import (
	"github.com/kev1nandreas/go-rest-api-template/src/factory"
	attachmentFactory "github.com/kev1nandreas/go-rest-api-template/src/modules/attachment/factory"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/repository"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/usecase"
	"gorm.io/gorm"
)

func NewSubmissionUsecase(db *gorm.DB, storage *factory.Storage) usecase.SubmissionUsecase {
	repo := repository.NewSubmissionPostgresRepository(db)
	return usecase.NewSubmissionUsecase(repo, attachmentFactory.NewObjectStore(storage), storage.UploadExpiry, storage.DownloadExpiry)
}
