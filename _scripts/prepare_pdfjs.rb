require "digest"
require "fileutils"
require "tmpdir"
require "yaml"

release = YAML.safe_load_file("_data/pdfjs.yml")
version = release.fetch("version")
digest = release.fetch("sha256")
destination = File.join("assets", "pdfjs-#{version}")
exit if File.file?(File.join(destination, "web", "viewer.html"))

FileUtils.mkdir_p("assets")
Dir.mktmpdir("pdfjs-", "assets") do |tmp|
  archive = File.join(tmp, "release.zip")
  url = "https://github.com/mozilla/pdf.js/releases/download/v#{version}/pdfjs-#{version}-legacy-dist.zip"
  abort "PDF.js download failed" unless system("curl", "-fsSL", "--retry", "3", "-o", archive, url)
  abort "Unexpected PDF.js checksum" unless Digest::SHA256.file(archive).hexdigest == digest

  viewer = File.join(tmp, "viewer")
  abort "PDF.js extraction failed" unless system("unzip", "-qo", archive, "-x", "*.map", "*.pdf", "-d", viewer)
  File.rename(viewer, destination)
end
