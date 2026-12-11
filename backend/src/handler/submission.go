package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/dto"
	"github.com/kev1nandreas/go-rest-api-template/src/modules/submission/usecase"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/pagination"
	"github.com/kev1nandreas/go-rest-api-template/src/shared/response"
)

type SubmissionHandler struct {
	usecase usecase.SubmissionUsecase
}

func NewSubmissionHandler(uc usecase.SubmissionUsecase) *SubmissionHandler {
	return &SubmissionHandler{usecase: uc}
}

// FindSubmissionsByMeeting godoc
// @Summary List submissions of a meeting with pagination
// @Description Includes the submitting user (id, name, username, school), grade and feedback. A student only sees their own submissions; a tutor only those of their own tutorials; an admin sees all.
// @Tags submission
// @Security JwtAuth
// @Produce json
// @Param id path string true "Meeting ID"
// @Param page query int false "Page" default(1)
// @Param page_size query int false "Page size" default(10)
// @Param sort query string false "Sort column"
// @Param order query string false "asc or desc"
// @Success 200 {array} dto.SubmissionResponse
// @Failure 404 {string} string "Meeting not found"
// @Router /meetings/{id}/submissions [get]
func (h *SubmissionHandler) FindSubmissionsByMeeting(c *gin.Context) {
	callerID, ok := h.callerID(c)
	if !ok {
		return
	}

	params := pagination.ParseParams(c)
	items, meta, err := h.usecase.FindByMeetingID(c.Param("id"), callerID, c.GetString("role"), params)
	if err != nil {
		h.fail(c, err, "Failed to retrieve submissions")
		return
	}

	response.NewPaginatedResponse("Submissions retrieved successfully", items, meta).Send(c)
}

// CreateUploadTicket godoc
// @Summary Get a ticket to upload the file of a submission
// @Description Students only, while the deadline is open and the tutor allows a file. Send the file to upload_url, then submit with its key.
// @Tags submission
// @Security JwtAuth
// @Accept json
// @Produce json
// @Param id path string true "Meeting ID"
// @Param input body dto.UploadTicketRequest true "File name and size"
// @Success 200 {object} dto.UploadTicket
// @Router /meetings/{id}/submissions/upload-url [post]
func (h *SubmissionHandler) CreateUploadTicket(c *gin.Context) {
	var input dto.UploadTicketRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.NewErrorResponse(http.StatusBadRequest, "Invalid request body", err.Error()).Send(c)
		return
	}
	callerID, ok := h.callerID(c)
	if !ok {
		return
	}
	ticket, err := h.usecase.PrepareUpload(c.Request.Context(), c.Param("id"), callerID, c.GetString("role"), input)
	if err != nil {
		h.fail(c, err, "Failed to prepare the upload")
		return
	}
	response.NewSuccessResponse("Upload ticket created", ticket).Send(c)
}

// CreateSubmission godoc
// @Summary Submit homework for a meeting
// @Description Students only. Creates the caller's submission, or replaces it when one exists and the tutor allows editing. Fails after the meeting's homework deadline.
// @Tags submission
// @Security JwtAuth
// @Accept json
// @Produce json
// @Param id path string true "Meeting ID"
// @Param input body dto.SubmitRequest true "Answer and/or file"
// @Success 201 {object} dto.SubmissionResponse
// @Failure 400 {string} string "Bad Request"
// @Failure 403 {string} string "Locked, editing disabled or not a student"
// @Failure 404 {string} string "Meeting not found"
// @Router /meetings/{id}/submissions [post]
func (h *SubmissionHandler) CreateSubmission(c *gin.Context) {
	var input dto.SubmitRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.NewErrorResponse(http.StatusBadRequest, "Invalid request body", err.Error()).Send(c)
		return
	}

	callerID, ok := h.callerID(c)
	if !ok {
		return
	}

	item, err := h.usecase.Submit(c.Request.Context(), c.Param("id"), callerID, c.GetString("role"), input)
	if err != nil {
		h.fail(c, err, "Failed to submit homework")
		return
	}

	response.Response{
		StatusCode: http.StatusCreated,
		Success:    true,
		Message:    "Submission saved successfully",
		Data:       item,
	}.Send(c)
}

// DownloadSubmission godoc
// @Summary Get a link to a submission's file
// @Tags submission
// @Security JwtAuth
// @Produce json
// @Param id path string true "Submission ID"
// @Param inline query bool false "Open in the browser when possible"
// @Success 200 {object} dto.DownloadResponse
// @Router /submissions/{id}/download [get]
func (h *SubmissionHandler) DownloadSubmission(c *gin.Context) {
	callerID, ok := h.callerID(c)
	if !ok {
		return
	}
	out, err := h.usecase.Download(c.Request.Context(), c.Param("id"), callerID, c.GetString("role"), c.Query("inline") == "true")
	if err != nil {
		h.fail(c, err, "Failed to open the file")
		return
	}
	response.NewSuccessResponse("Download link created", out).Send(c)
}

// DeleteSubmission godoc
// @Summary Delete a submission by ID
// @Description Only the user who made the submission.
// @Tags submission
// @Security JwtAuth
// @Produce json
// @Param id path string true "Submission ID"
// @Success 204 {string} string "Deleted"
// @Failure 403 {string} string "Not the owner"
// @Failure 404 {string} string "Not found"
// @Router /submissions/{id} [delete]
func (h *SubmissionHandler) DeleteSubmission(c *gin.Context) {
	callerID, ok := h.callerID(c)
	if !ok {
		return
	}

	if err := h.usecase.Delete(c.Request.Context(), c.Param("id"), callerID); err != nil {
		h.fail(c, err, "Failed to delete submission")
		return
	}

	response.Response{
		StatusCode: http.StatusNoContent,
		Success:    true,
		Message:    "Submission deleted successfully",
		Data:       true,
	}.Send(c)
}

// RequestChanges godoc
// @Summary Ask the student for changes
// @Description Reopens the submission for its student, even after the deadline or a grade, and clears the grade. Only the tutor of the meeting's tutorial, or an admin.
// @Tags submission
// @Security JwtAuth
// @Accept json
// @Produce json
// @Param id path string true "Submission ID"
// @Param input body dto.RequestChangesRequest true "What to change"
// @Success 200 {object} dto.SubmissionResponse
// @Router /submissions/{id}/request-changes [put]
func (h *SubmissionHandler) RequestChanges(c *gin.Context) {
	var input dto.RequestChangesRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.NewErrorResponse(http.StatusBadRequest, "Invalid request body", err.Error()).Send(c)
		return
	}
	callerID, ok := h.callerID(c)
	if !ok {
		return
	}
	item, err := h.usecase.RequestChanges(c.Param("id"), callerID, c.GetString("role"), input)
	if err != nil {
		h.fail(c, err, "Failed to request changes")
		return
	}
	response.NewSuccessResponse("Changes requested", item).Send(c)
}

// GradeSubmission godoc
// @Summary Grade a submission
// @Description Sets grade (0-100) and feedback. Only the tutor of the meeting's tutorial, or an admin.
// @Tags submission
// @Security JwtAuth
// @Accept json
// @Produce json
// @Param id path string true "Submission ID"
// @Param input body dto.GradeSubmissionRequest true "Grade and feedback"
// @Success 200 {object} dto.SubmissionResponse
// @Failure 400 {string} string "Bad Request"
// @Failure 403 {string} string "Not a tutor"
// @Failure 404 {string} string "Not found"
// @Router /submissions/{id}/grade [put]
func (h *SubmissionHandler) GradeSubmission(c *gin.Context) {
	var input dto.GradeSubmissionRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		response.NewErrorResponse(http.StatusBadRequest, "Invalid request body", err.Error()).Send(c)
		return
	}

	callerID, ok := h.callerID(c)
	if !ok {
		return
	}

	item, err := h.usecase.Grade(c.Param("id"), callerID, c.GetString("role"), input)
	if err != nil {
		h.fail(c, err, "Failed to grade submission")
		return
	}

	response.NewSuccessResponse("Submission graded successfully", item).Send(c)
}

func (h *SubmissionHandler) callerID(c *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(c.GetString("user_id"))
	if err != nil {
		response.NewErrorResponse(http.StatusUnauthorized, "Unauthorized", "invalid token, please log in again").Send(c)
		return uuid.Nil, false
	}
	return id, true
}

func (h *SubmissionHandler) fail(c *gin.Context, err error, msg string) {
	switch {
	case errors.Is(err, usecase.ErrMeetingNotFound), errors.Is(err, usecase.ErrSubmissionNotFound):
		response.NewErrorResponse(http.StatusNotFound, "Not found", err.Error()).Send(c)
	case errors.Is(err, usecase.ErrForbidden), errors.Is(err, usecase.ErrGradeForbidden), errors.Is(err, usecase.ErrNotAllowed),
		errors.Is(err, usecase.ErrLocked), errors.Is(err, usecase.ErrEditDisabled), errors.Is(err, usecase.ErrGraded):
		response.NewErrorResponse(http.StatusForbidden, "Forbidden", err.Error()).Send(c)
	case errors.Is(err, usecase.ErrNoHomework), errors.Is(err, usecase.ErrBadRequest):
		response.NewErrorResponse(http.StatusBadRequest, "Bad request", err.Error()).Send(c)
	case errors.Is(err, usecase.ErrStorage):
		response.NewErrorResponse(http.StatusServiceUnavailable, "File storage unavailable", err.Error()).Send(c)
	default:
		response.NewErrorResponse(http.StatusInternalServerError, msg, err.Error()).Send(c)
	}
}
