(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)
  const tabs = [...document.querySelectorAll('.admin-tabs [data-tab]')]
  const articleList = $('article-list')
  const editor = $('article-editor')
  const notice = $('admin-notice')
  const statusLabels = { draft: 'پیش نویس', published: 'منتشرشده' }
  let csrf = ''
  let articles = []
  let currentId = ''
  let coverFile = ''
  let coverPath = ''
  let activeLanguage = 'fa'
  let noticeTimer

  function localDate() {
    const now = new Date()
    const offset = now.getTimezoneOffset() * 60_000
    return new Date(now.getTime() - offset).toISOString().slice(0, 10)
  }

  function showNotice(message, kind = 'ok') {
    notice.textContent = message
    notice.className = `notice ${kind}`
    notice.hidden = false
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { notice.hidden = true }, 6500)
  }

  async function api(url, options = {}) {
    const headers = new Headers(options.headers || {})
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    if (options.method && options.method !== 'GET' && csrf) headers.set('X-CSRF-Token', csrf)
    const response = await fetch(url, { credentials: 'same-origin', ...options, headers })
    const nextCsrf = response.headers.get('X-CSRF-Token')
    if (nextCsrf) csrf = nextCsrf
    let data = {}
    if ((response.headers.get('content-type') || '').includes('application/json')) {
      data = await response.json().catch(() => ({}))
    }
    if (response.status === 401) {
      window.location.reload()
      throw new Error('نشست ورود منقضی شده است؛ صفحه دوباره بارگذاری می شود.')
    }
    if (!response.ok) throw new Error(data.error || 'درخواست انجام نشد؛ دوباره تلاش کنید.')
    return data
  }

  function setTab(name) {
    tabs.forEach((button) => {
      const selected = button.dataset.tab === name
      button.classList.toggle('active', selected)
      button.setAttribute('aria-selected', String(selected))
    })
    document.querySelectorAll('.tab-panel').forEach((panel) => { panel.hidden = panel.id !== `${name}-panel` })
    if (name === 'articles') loadArticles().catch((error) => showNotice(error.message, 'error'))
  }

  function addText(parent, tag, text, className) {
    const node = document.createElement(tag)
    node.textContent = text || ''
    if (className) node.className = className
    parent.append(node)
    return node
  }

  function renderArticles() {
    const query = $('article-search').value.trim().toLocaleLowerCase()
    const status = $('article-status').value
    const shown = articles.filter((article) => {
      if (status !== 'all' && article.status !== status) return false
      const haystack = `${article.slug} ${article.titleFa} ${article.titleEn}`.toLocaleLowerCase()
      return !query || haystack.includes(query)
    })
    articleList.replaceChildren()
    if (!shown.length) {
      addText(articleList, 'p', articles.length ? 'مقاله ای با این جستجو یا فیلتر پیدا نشد.' : 'هنوز مقاله ای ثبت نشده است.', 'empty')
      return
    }
    for (const article of shown) {
      const card = document.createElement('article')
      card.className = 'article-card'
      const copy = document.createElement('div')
      copy.className = 'article-card-copy'
      addText(copy, 'h3', article.titleFa || article.titleEn || 'بدون عنوان')
      addText(copy, 'p', article.titleEn || 'عنوان انگلیسی ثبت نشده', 'article-card-en')
      addText(copy, 'code', `/${article.slug}/`, 'article-slug')
      const badge = addText(copy, 'span', statusLabels[article.status] || article.status, `badge article-status-${article.status}`)
      badge.setAttribute('aria-label', 'وضعیت مقاله')
      if (article.publishedAt) addText(copy, 'span', article.publishedAt, 'article-date')
      const edit = document.createElement('button')
      edit.type = 'button'
      edit.className = 'quiet'
      edit.textContent = 'ویرایش'
      edit.addEventListener('click', () => openArticle(article.id).catch((error) => showNotice(error.message, 'error')))
      card.append(copy, edit)
      articleList.append(card)
    }
  }

  async function loadArticles() {
    const result = await api('/admin/api/articles')
    articles = result.articles || []
    renderArticles()
  }

  function displayCover(path, file = '') {
    const image = $('cover-preview')
    const empty = $('cover-empty')
    const src = file ? `/admin/api/covers/${encodeURIComponent(file)}` : path
    if (!src) {
      image.removeAttribute('src')
      image.hidden = true
      empty.hidden = false
      return
    }
    image.src = src
    image.hidden = false
    empty.hidden = true
    image.onerror = () => {
      image.hidden = true
      empty.hidden = false
      empty.textContent = 'پیش نمایش کاور در دسترس نیست؛ برای انتشار دوباره آن را بارگذاری کنید.'
    }
    image.onload = () => { empty.textContent = 'هنوز کاوری انتخاب نشده' }
  }

  function resetEditor() {
    editor.reset()
    $('article-id').value = ''
    $('article-slug').value = ''
    $('article-date').value = localDate()
    for (const lang of ['fa', 'en']) {
      $(`title-${lang}`).value = ''
      $(`meta-${lang}`).value = ''
      $(`body-${lang}`).innerHTML = ''
      $(`category-${lang}`).value = ''
      $(`tags-${lang}`).value = ''
      $(`cover-alt-${lang}`).value = ''
    }
    currentId = ''
    coverFile = ''
    coverPath = ''
    $('cover-file').value = ''
    $('editor-heading').textContent = 'مقالهٔ تازه'
    $('return-draft').hidden = true
    $('delete-article').hidden = true
    $('save-draft').disabled = false
    $('publish-article').disabled = false
    $('editor-status').textContent = ''
    displayCover('')
    setLanguage('fa')
  }

  function setLanguage(lang) {
    activeLanguage = lang
    document.querySelectorAll('.lang-tab').forEach((button) => {
      const selected = button.dataset.lang === lang
      button.classList.toggle('active', selected)
      button.setAttribute('aria-selected', String(selected))
    })
    document.querySelectorAll('.language-editor').forEach((panel) => { panel.hidden = panel.dataset.language !== lang })
  }

  function fillEditor(article) {
    currentId = article.id || ''
    $('article-id').value = currentId
    $('article-slug').value = article.slug || ''
    $('article-date').value = article.publishedAt || localDate()
    $('category-fa').value = article.category?.fa || ''
    $('category-en').value = article.category?.en || ''
    $('tags-fa').value = (article.tags?.fa || []).join('، ')
    $('tags-en').value = (article.tags?.en || []).join(', ')
    for (const lang of ['fa', 'en']) {
      $(`title-${lang}`).value = article[lang]?.title || ''
      $(`meta-${lang}`).value = article[lang]?.metaDescription || ''
      $(`body-${lang}`).innerHTML = article[lang]?.bodyHtml || ''
      $(`cover-alt-${lang}`).value = article.cover?.alt?.[lang] || ''
    }
    coverFile = article.cover?.file || ''
    coverPath = article.cover?.path || ''
    $('cover-file').value = ''
    $('editor-heading').textContent = article.fa?.title || article.en?.title || 'ویرایش مقاله'
    $('return-draft').hidden = article.status !== 'published'
    $('delete-article').hidden = false
    $('editor-status').textContent = article.status === 'published' ? 'وضعیت فعلی: منتشرشده' : 'وضعیت فعلی: پیش نویس'
    displayCover(coverPath, coverFile)
  }

  async function openArticle(id) {
    const result = await api(`/admin/api/articles/${encodeURIComponent(id)}`)
    fillEditor(result.article)
    showEditor(true)
  }

  function showEditor(open) {
    editor.hidden = !open
    $('article-list').hidden = open
    document.querySelector('.article-filters').hidden = open
    document.querySelector('.article-toolbar').hidden = open
    if (open) $('article-slug').focus()
  }

  function splitTags(value) {
    return value.split(/[,،\n]/).map((tag) => tag.trim()).filter(Boolean)
  }

  function editorPayload(status) {
    return {
      slug: $('article-slug').value,
      publishedAt: $('article-date').value,
      status,
      category: { fa: $('category-fa').value, en: $('category-en').value },
      tags: { fa: splitTags($('tags-fa').value), en: splitTags($('tags-en').value) },
      fa: { title: $('title-fa').value, metaDescription: $('meta-fa').value, bodyHtml: $('body-fa').innerHTML },
      en: { title: $('title-en').value, metaDescription: $('meta-en').value, bodyHtml: $('body-en').innerHTML },
      cover: {
        file: coverFile,
        path: coverPath,
        alt: { fa: $('cover-alt-fa').value, en: $('cover-alt-en').value },
      },
    }
  }

  function setBusy(busy) {
    for (const id of ['save-draft', 'return-draft', 'publish-article', 'delete-article', 'close-editor']) $(id).disabled = busy
    $('editor-status').textContent = busy ? 'در حال انجام… لطفاً این صفحه را نبندید.' : ''
  }

  async function waitForJob(jobId) {
    setBusy(true)
    try {
      for (let attempt = 0; attempt < 300; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
        const result = await api(`/admin/api/jobs/${encodeURIComponent(jobId)}`)
        if (result.job?.state === 'done') return result.job
        if (result.job?.state === 'error') throw new Error(result.job.message || result.job.error || 'ساخت و انتشار ناموفق بود.')
      }
      throw new Error('ساخت بیش از پنج دقیقه طول کشید؛ وضعیت را از فهرست تازه سازی شده بررسی کنید.')
    } finally {
      setBusy(false)
    }
  }

  async function saveArticle(status) {
    if (!$('article-slug').reportValidity()) return
    const payload = editorPayload(status)
    setBusy(true)
    try {
      const result = await api(currentId ? `/admin/api/articles/${encodeURIComponent(currentId)}` : '/admin/api/articles', {
        method: currentId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      currentId = result.article.id
      $('article-id').value = currentId
      if (result.job?.id) {
        const job = await waitForJob(result.job.id)
        showNotice(job.message || 'مقاله با موفقیت به روزرسانی شد.')
      } else {
        showNotice(status === 'published' ? 'مقاله منتشر شد.' : 'پیش نویس ذخیره شد.')
      }
      await loadArticles()
      fillEditor({ ...payload, id: currentId })
      $('return-draft').hidden = status !== 'published'
      $('editor-status').textContent = status === 'published' ? 'وضعیت فعلی: منتشرشده' : 'وضعیت فعلی: پیش نویس'
    } catch (error) {
      showNotice(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function deleteCurrentArticle() {
    if (!currentId) return
    if (!window.confirm('این مقاله حذف شود؟ مسیرهای فارسی و انگلیسی آن نیز از سایت و sitemap برداشته می شوند.')) return
    setBusy(true)
    try {
      const result = await api(`/admin/api/articles/${encodeURIComponent(currentId)}`, { method: 'DELETE' })
      if (result.job?.id) {
        const job = await waitForJob(result.job.id)
        showNotice(job.message || 'مقاله حذف شد.')
      } else {
        showNotice('مقاله حذف شد.')
      }
      await loadArticles()
      showEditor(false)
      resetEditor()
    } catch (error) {
      showNotice(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function compressedJpeg(file) {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('مرورگر نتوانست تصویر را پردازش کند.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
    if (!blob) throw new Error('تبدیل تصویر به JPEG انجام نشد.')
    if (blob.size > 5 * 1024 * 1024) blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.7))
    if (!blob || blob.size > 5 * 1024 * 1024) throw new Error('حجم عکس بعد از فشرده سازی هنوز بیشتر از ۵ مگابایت است.')
    return blob
  }

  async function uploadCover(file) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showNotice('فایل انتخاب شده تصویر نیست.', 'error')
      return
    }
    $('cover-file').disabled = true
    try {
      const blob = await compressedJpeg(file)
      const image = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('خواندن تصویر ناموفق بود.'))
        reader.readAsDataURL(blob)
      })
      const result = await api('/admin/api/covers', { method: 'POST', body: JSON.stringify({ image }) })
      coverFile = result.file
      coverPath = result.path
      displayCover(coverPath, coverFile)
      showNotice(`کاور فشرده شد و بارگذاری شد (${Math.round(result.bytes / 1024)} کیلوبایت).`)
    } catch (error) {
      showNotice(error.message, 'error')
    } finally {
      $('cover-file').disabled = false
    }
  }

  tabs.forEach((button) => button.addEventListener('click', () => setTab(button.dataset.tab)))
  $('new-article').addEventListener('click', () => { resetEditor(); showEditor(true) })
  $('close-editor').addEventListener('click', () => { showEditor(false); resetEditor() })
  $('article-search').addEventListener('input', renderArticles)
  $('article-status').addEventListener('change', renderArticles)
  document.querySelectorAll('.lang-tab').forEach((button) => button.addEventListener('click', () => setLanguage(button.dataset.lang)))
  $('cover-file').addEventListener('change', (event) => uploadCover(event.target.files?.[0]))
  $('save-draft').addEventListener('click', () => saveArticle('draft'))
  $('return-draft').addEventListener('click', () => saveArticle('draft'))
  $('publish-article').addEventListener('click', () => saveArticle('published'))
  $('delete-article').addEventListener('click', deleteCurrentArticle)
  document.querySelectorAll('.editor-toolbar button[data-command]').forEach((button) => {
    button.addEventListener('mousedown', (event) => event.preventDefault())
    button.addEventListener('click', () => {
      const body = $(`body-${activeLanguage}`)
      body.focus()
      document.execCommand(button.dataset.command, false, button.dataset.value || null)
    })
  })
  document.querySelectorAll('.rich-editor').forEach((body) => {
    body.addEventListener('paste', (event) => {
      event.preventDefault()
      const text = (event.clipboardData || window.clipboardData).getData('text/plain')
      document.execCommand('insertText', false, text)
    })
    body.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') {
        event.preventDefault()
        document.execCommand('insertText', false, '    ')
      }
    })
  })
  document.querySelectorAll('form[action="/admin/update"] button.danger').forEach((button) => {
    button.addEventListener('click', (event) => {
      if (!window.confirm('این درخواست تماس حذف شود؟')) event.preventDefault()
    })
  })
  setTab('contacts')
})()
