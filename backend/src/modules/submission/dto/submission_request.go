package dto

// SubmittedFile is a file already uploaded with an upload ticket.
type SubmittedFile struct {
	Key  string `json:"key" binding:"required"`
	Name string `json:"name" binding:"required,max=100"`
}

// SubmitRequest creates the caller's submission, or replaces it when one exists (if the
// tutor allows editing). The meeting comes from the URL, the user from the JWT.
type SubmitRequest struct {
	Answer string `json:"answer" binding:"max=10000"`
	// File is a newly uploaded file. KeepFile keeps the file of the current submission
	// when File is empty; with neither, the submission ends up without a file.
	File     *SubmittedFile `json:"file"`
	KeepFile bool           `json:"keep_file"`
}

// UploadTicketRequest asks for permission to upload the one file of a submission.
type UploadTicketRequest struct {
	Name string `json:"name" binding:"required,max=100"`
	Size int64  `json:"size" binding:"required,gt=0"`
}

// UploadTicket is what the client needs to send the file straight to storage.
type UploadTicket struct {
	UploadURL   string            `json:"upload_url"`
	Fields      map[string]string `json:"fields"`
	Key         string            `json:"key"`
	ContentType string            `json:"content_type"`
	ExpiresIn   int               `json:"expires_in"`
}

// DownloadResponse is a short-lived link to a submission's file.
type DownloadResponse struct {
	URL         string `json:"url"`
	Name        string `json:"name"`
	ContentType string `json:"content_type"`
	Inline      bool   `json:"inline"`
	ExpiresIn   int    `json:"expires_in"`
}

// RequestChangesRequest asks the student to send a new version.
type RequestChangesRequest struct {
	Note string `json:"note" binding:"required,max=500"`
}

// GradeSubmissionRequest: grade is 0-100 (a pointer so that 0 counts as given).
type GradeSubmissionRequest struct {
	Grade    *int   `json:"grade" binding:"required,gte=0,lte=100"`
	Feedback string `json:"feedback" binding:"max=500"`
}
