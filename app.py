from flask import Flask, render_template, request, jsonify, Response, stream_with_context
import yt_dlp
import logging

app = Flask(__name__)
logging.basicConfig(level=logging.DEBUG)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/info', methods=['POST'])
def get_video_info():
    data = request.json
    url = data.get('url')
    html_content = data.get('html_content')

    if not url and not html_content:
        return jsonify({'error': 'No URL or Source Code provided'}), 400

    try:
        ydl_opts = {
            'quiet': True,
            'no_warnings': True,
        }
        
        info = None
        
        if html_content:
            # Try to extract video info from HTML source
            # We can't easily use yt-dlp on raw HTML string directly for all extractors,
            # but we can try to find the video URL using regex or pass a data URI (unreliable).
            # Better approach: Use regex to find hd_src or sd_src
            import re
            
            # Common patterns for FB video sources
            hd_src = re.search(r'hd_src:"([^"]+)"', html_content)
            sd_src = re.search(r'sd_src:"([^"]+)"', html_content)
            
            video_url = None
            if hd_src:
                video_url = hd_src.group(1)
            elif sd_src:
                video_url = sd_src.group(1)
                
            if not video_url:
                 # Try another pattern often found in "playable_url"
                 playable_url = re.search(r'"playable_url":"([^"]+)"', html_content)
                 if playable_url:
                     video_url = playable_url.group(1).replace('\\/', '/')
            
            if video_url:
                # We found a direct URL, let's try to get metadata if possible, or just return what we have
                info = {
                    'title': 'Private/Friend Video',
                    'thumbnail': '', # Could also extract 'preferred_thumbnail'
                    'duration': 0,
                    'uploader': 'Unknown',
                    'url': video_url
                }
            else:
                return jsonify({'error': 'Could not extract video URL from source. Make sure you copied the full page source.'}), 400
                
        else:
            # Standard URL extraction
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(url, download=False)

        # Extract relevant info
        video_data = {
            'title': info.get('title', 'Facebook Video'),
            'thumbnail': info.get('thumbnail', ''),
            'duration': info.get('duration', 0),
            'uploader': info.get('uploader', 'Unknown'),
            'download_url': info.get('url') # Direct URL if available
        }
        
        return jsonify(video_data)

    except Exception as e:
        app.logger.error(f"Error extracting info: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/download')
def download_video():
    url = request.args.get('url')
    if not url:
        return "No URL provided", 400

    try:
        ydl_opts = {
            'format': 'best',
            'quiet': True,
        }
        
        # We will stream the download to the user
        # This is a bit tricky with yt-dlp directly to response stream without saving.
        # A common approach is to let yt-dlp download to a buffer or pipe.
        # For simplicity in this MVP, we might just redirect to the direct video URL if available,
        # OR we can use yt-dlp to stream to stdout and pipe that to the response.
        
        # Let's try to get the direct URL first, which is often easier for the browser to handle or download.
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            download_url = info.get('url')
            title = info.get('title', 'video')
            
            # If we have a direct URL, we can redirect or fetch and stream.
            # Redirecting is easiest but might not force download.
            # Fetching and streaming is better for "Download" experience.
            
            import requests
            req = requests.get(download_url, stream=True)
            
            # Handle unicode filenames in Content-Disposition
            import urllib.parse
            filename = f"{title}.mp4"
            try:
                filename.encode('latin-1')
                content_disposition = f'attachment; filename="{filename}"'
            except UnicodeEncodeError:
                # RFC 5987
                encoded_filename = urllib.parse.quote(filename)
                content_disposition = f"attachment; filename*=UTF-8''{encoded_filename}"

            return Response(
                stream_with_context(req.iter_content(chunk_size=1024)),
                content_type=req.headers['content-type'],
                headers={
                    'Content-Disposition': content_disposition
                }
            )

    except Exception as e:
        app.logger.error(f"Error downloading: {e}")
        return f"Error: {e}", 500

if __name__ == '__main__':
    app.run(debug=True)
