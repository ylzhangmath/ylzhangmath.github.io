require "digest"
require "fileutils"

Dir.chdir("_site") do
  digest = Digest::SHA256.file("css/main.css").hexdigest[0, 16]
  filename = "main.#{digest}.css"
  FileUtils.cp("css/main.css", "css/#{filename}")

  Dir.glob("**/*.html").each do |path|
    html = File.read(path)
    if html.gsub!(%r{(href="[^"]*/css/)main\.css"}, "\\1#{filename}\"")
      File.write(path, html)
    end
  end
end
