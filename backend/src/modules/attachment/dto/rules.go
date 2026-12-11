package dto

import (
	"fmt"
	"path/filepath"
	"strings"
)

// Attachment categories.
const (
	TypePPT     = "ppt"
	TypePicture = "picture"
	TypeBook    = "book"
	TypeVideo   = "video"
	TypeOther   = "other"
)

// Types lists the valid categories, in display order.
var Types = []string{TypePPT, TypePicture, TypeBook, TypeVideo, TypeOther}

const mb = 1 << 20

// MaxBytes is the largest file allowed per category.
var MaxBytes = map[string]int64{
	TypePPT:     100 * mb,
	TypePicture: 25 * mb,
	TypeBook:    200 * mb,
	TypeVideo:   1024 * mb,
	TypeOther:   100 * mb,
}

// contentTypes maps a file extension to the content type we store and serve, per
// category. The type always comes from here, never from the client.
var contentTypes = map[string]map[string]string{
	TypePPT: {
		".ppt":  "application/vnd.ms-powerpoint",
		".pps":  "application/vnd.ms-powerpoint",
		".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
		".ppsx": "application/vnd.openxmlformats-officedocument.presentationml.slideshow",
		".odp":  "application/vnd.oasis.opendocument.presentation",
		".key":  "application/vnd.apple.keynote",
		".pdf":  "application/pdf", // slides exported as PDF
	},
	TypePicture: {
		".jpg":  "image/jpeg",
		".jpeg": "image/jpeg",
		".png":  "image/png",
		".gif":  "image/gif",
		".webp": "image/webp",
		".bmp":  "image/bmp",
	},
	TypeBook: {
		".pdf":  "application/pdf",
		".epub": "application/epub+zip",
		".mobi": "application/x-mobipocket-ebook",
	},
	TypeVideo: {
		".mp4":  "video/mp4",
		".m4v":  "video/mp4",
		".webm": "video/webm",
		".mov":  "video/quicktime",
		".mkv":  "video/x-matroska",
	},
}

// blockedOther are extensions never accepted as "other": things a browser or OS would run.
var blockedOther = map[string]bool{
	".exe": true, ".msi": true, ".bat": true, ".cmd": true, ".com": true, ".scr": true,
	".sh": true, ".js": true, ".mjs": true, ".jar": true, ".php": true, ".html": true,
	".htm": true, ".svg": true, ".xhtml": true, ".dll": true, ".apk": true,
}

// ValidType reports whether t is one of the categories.
func ValidType(t string) bool {
	for _, v := range Types {
		if v == t {
			return true
		}
	}
	return false
}

// Ext returns the lower-case extension of a file name, with the dot.
func Ext(name string) string { return strings.ToLower(filepath.Ext(name)) }

// ContentTypeFor validates that fileName fits the category and returns the content
// type to store. "other" accepts any extension except the blocked ones.
func ContentTypeFor(attachmentType, fileName string) (string, error) {
	if !ValidType(attachmentType) {
		return "", fmt.Errorf("type must be one of: %s", strings.Join(Types, ", "))
	}
	ext := Ext(fileName)
	if attachmentType == TypeOther {
		if ext == "" || blockedOther[ext] {
			return "", fmt.Errorf("files of type %q are not allowed", ext)
		}
		return "application/octet-stream", nil
	}
	ct, ok := contentTypes[attachmentType][ext]
	if !ok {
		return "", fmt.Errorf("a %s file cannot be %q", attachmentType, ext)
	}
	return ct, nil
}

// ContentTypeByName picks the content type from a file name's extension alone, across
// all categories, so a PDF or a picture is served as one wherever it was uploaded. It
// refuses blocked extensions; an unknown extension is application/octet-stream.
func ContentTypeByName(fileName string) (string, error) {
	ext := Ext(fileName)
	if ext == "" || blockedOther[ext] {
		return "", fmt.Errorf("files of type %q are not allowed", ext)
	}
	for _, t := range []string{TypePicture, TypeBook, TypeVideo, TypePPT} {
		if ct, ok := contentTypes[t][ext]; ok {
			return ct, nil
		}
	}
	return "application/octet-stream", nil
}

// CanOpenInline reports whether a stored file is served to be opened in the browser
// rather than downloaded. It is always true: files are never forced to download. This is
// safe because the content type is picked by the server from a fixed list (never by the
// client), and web-page types (html, svg, js) are blocked at upload. A type the browser
// cannot show, such as a presentation, is still saved by the browser itself.
func CanOpenInline(string) bool { return true }
