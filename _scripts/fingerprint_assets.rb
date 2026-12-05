require "digest"
require "fileutils"

Dir.chdir("_site") do
  stylesheets = %w[main paper-viewer].to_h do |name|
    source = "css/#{name}.css"
    digest = Digest::SHA256.file(source).hexdigest[0, 16]
    filename = "#{name}.#{digest}.css"
    FileUtils.cp(source, "css/#{filename}")
    [name, filename]
  end

  Dir.glob("**/*.html").each do |path|
    html = File.read(path)
    changed = html.gsub!(%r{(href="[^"]*/css/)(main|paper-viewer)\.css"}) do
      "#{$1}#{stylesheets.fetch($2)}\""
    end
    File.write(path, html) if changed
  end
end
