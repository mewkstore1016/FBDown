document.addEventListener('DOMContentLoaded', () => {
    // Theme Toggle Logic
    const themeToggle = document.getElementById('theme-toggle');
    const html = document.documentElement;
    const icon = themeToggle.querySelector('i');

    // Check for saved theme preference
    const savedTheme = localStorage.getItem('theme') || 'light';
    html.setAttribute('data-theme', savedTheme);
    updateIcon(savedTheme);

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const currentTheme = html.getAttribute('data-theme');
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';

            html.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            updateIcon(newTheme);
        });
    }

    function updateIcon(theme) {
        if (!icon) return;
        if (theme === 'dark') {
            icon.classList.remove('fa-moon');
            icon.classList.add('fa-sun');
        } else {
            icon.classList.remove('fa-sun');
            icon.classList.add('fa-moon');
        }
    }

    // Video Downloader Logic
    const videoUrlInput = document.getElementById('videoUrl');
    const clearBtn = document.getElementById('clearBtn');
    const sourceCodeInput = document.getElementById('sourceCode');
    const modeToggleBtn = document.getElementById('modeToggleBtn');
    const publicInputGroup = document.getElementById('public-input-group');
    const privateInputGroup = document.getElementById('private-input-group');

    const getBtn = document.getElementById('getBtn');
    const errorMsg = document.getElementById('error-msg');
    const resultCard = document.getElementById('result');
    const thumb = document.getElementById('thumb');
    const videoTitle = document.getElementById('videoTitle');
    const videoDuration = document.getElementById('videoDuration');
    const videoUploader = document.getElementById('videoUploader');
    const downloadBtn = document.getElementById('downloadBtn');

    let isPrivateMode = false;

    // Clear Button Logic
    if (videoUrlInput && clearBtn) {
        videoUrlInput.addEventListener('input', () => {
            if (videoUrlInput.value.trim()) {
                clearBtn.classList.remove('hidden');
            } else {
                clearBtn.classList.add('hidden');
            }
        });

        clearBtn.addEventListener('click', () => {
            videoUrlInput.value = '';
            clearBtn.classList.add('hidden');
            videoUrlInput.focus();
        });
    }

    // Mode Toggle Logic
    if (modeToggleBtn) {
        modeToggleBtn.addEventListener('click', () => {
            isPrivateMode = !isPrivateMode;

            if (isPrivateMode) {
                publicInputGroup.classList.add('hidden');
                privateInputGroup.classList.remove('hidden');
                modeToggleBtn.innerHTML = '<i class="fa-brands fa-facebook"></i> Download Public Video';
                errorMsg.textContent = '';
            } else {
                publicInputGroup.classList.remove('hidden');
                privateInputGroup.classList.add('hidden');
                modeToggleBtn.innerHTML = '<i class="fa-solid fa-user-secret"></i> Download Private Video';
                errorMsg.textContent = '';
            }
        });
    }

    if (getBtn) {
        getBtn.addEventListener('click', async () => {
            let payload = {};

            if (isPrivateMode) {
                const source = sourceCodeInput.value.trim();
                if (!source) {
                    showError('Please paste the video page source code.');
                    return;
                }
                payload = { html_content: source };
            } else {
                const url = videoUrlInput.value.trim();
                if (!url) {
                    showError('Please paste a valid Facebook video URL.');
                    return;
                }
                payload = { url: url };
            }

            // Reset UI
            showError('');
            resultCard.classList.add('hidden');
            setLoading(true);

            try {
                const response = await fetch('/api/info', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || 'Failed to fetch video info.');
                }

                // Update UI with data
                thumb.src = data.thumbnail || '';
                videoTitle.textContent = data.title || 'Facebook Video';
                videoDuration.innerHTML = `<i class="far fa-clock"></i> ${formatDuration(data.duration)}`;
                videoUploader.innerHTML = `<i class="far fa-user"></i> ${data.uploader || 'Unknown'}`;

                // Set download link
                if (data.download_url) {
                    downloadBtn.href = data.download_url;
                    downloadBtn.setAttribute('download', '');
                } else {
                    downloadBtn.href = `/api/download?url=${encodeURIComponent(payload.url || '')}`;
                }

                resultCard.classList.remove('hidden');

            } catch (err) {
                showError(err.message);
            } finally {
                setLoading(false);
            }
        });
    }

    function setLoading(isLoading) {
        if (isLoading) {
            getBtn.classList.add('loading');
            getBtn.disabled = true;
        } else {
            getBtn.classList.remove('loading');
            getBtn.disabled = false;
        }
    }

    function showError(msg) {
        errorMsg.textContent = msg;
    }

    function formatDuration(seconds) {
        if (!seconds) return '0:00';
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    }
});
