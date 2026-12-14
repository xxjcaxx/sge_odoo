import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, symlink, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer as createViteServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('professor can edit stored test results and recalculate qualifications', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'odoo-progress-test-'))
  let server
  t.after(async () => {
    if (server && server.exitCode === null && server.signalCode === null) {
      server.kill()
      await once(server, 'exit')
    }
    await rm(dir, { recursive: true, force: true })
  })
  await mkdir(join(dir, 'server'))
  await Promise.all([
    copyFile(join(root, 'package.json'), join(dir, 'package.json')),
    copyFile(join(root, 'server/index.js'), join(dir, 'server/index.js')),
    copyFile(join(root, 'server/db.js'), join(dir, 'server/db.js')),
    symlink(join(root, 'node_modules'), join(dir, 'node_modules'), 'dir'),
  ])

  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve, reject) => socket.close((error) => error ? reject(error) : resolve()))
  server = spawn(process.execPath, [join(dir, 'server/index.js')], {
    env: { ...process.env, PORT: String(port), PROFESSOR_PASSWORD: 'test-password' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let timeout
  try {
    await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(() => { throw new Error('Test server exited before starting') }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Test server did not start')), 5000) }),
    ])
  } finally {
    clearTimeout(timeout)
  }

  const request = async (path, { method = 'GET', body, password } = {}) => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(password ? { 'x-professor-password': password } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { status: response.status, body: await response.json() }
  }
  const password = 'test-password'
  const original = [
    { title: 'First', status: 'fail', detail: 'Needs review' },
    { title: 'Second', status: 'warn', detail: '' },
  ]
  const updated = [{ ...original[0], status: 'ok' }, original[1]]
  const path = '/api/professor/progress/STUDENT/practica_test'

  assert.equal((await request('/api/identify', { method: 'POST', body: { nia: 'STUDENT', name: 'Student' } })).status, 200)
  assert.equal((await request('/api/progress', {
    method: 'POST', body: { nia: 'STUDENT', slug: 'practica_test', results: original, formValues: { field: 'preserved' } },
  })).status, 200)
  assert.equal((await request(path, { method: 'PATCH', body: { results: updated } })).status, 401)
  assert.equal((await request(path, { method: 'PATCH', password, body: { results: [{ ...updated[0], status: 'invalid' }] } })).status, 400)
  assert.equal((await request(path, { method: 'PATCH', password, body: { results: {} } })).status, 400)
  assert.equal((await request('/api/professor/progress/STUDENT/missing', { method: 'PATCH', password, body: { results: updated } })).status, 404)
  assert.deepEqual((await request('/api/progress/STUDENT')).body[0].results, original)
  assert.equal((await request(path, { method: 'PATCH', password, body: { results: updated } })).status, 200)

  const report = (await request('/api/professor/report?slugs=practica_test', { password })).body
  const student = report.rows[0]
  assert.equal(student.exercises.practica_test.pct, 50)
  assert.equal(student.finalGrade, 50)
  assert.deepEqual(student.exercises.practica_test.results, updated)
  assert.deepEqual(student.exercises.practica_test.formValues, { field: 'preserved' })
  const progress = (await request('/api/progress/STUDENT')).body[0]
  assert.deepEqual(progress.results, updated)
  assert.equal(progress.score, '1 OK · 1 parcial · 0 KO')
  assert.deepEqual([progress.ok_count, progress.warn_count, progress.fail_count, progress.total_count], [1, 1, 0, 2])

  assert.equal((await request(path, { method: 'PATCH', password, body: { results: [] } })).status, 200)
  const empty = (await request('/api/progress/STUDENT')).body[0]
  assert.equal(empty.score, 'Sense proves executades')
  assert.equal(empty.total_count, 0)
})

test('professor report renders editable grades and escapes editor content', async (t) => {
  const vite = await createViteServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  t.after(() => vite.close())
  const { renderProfessorPage } = await vite.ssrLoadModule('/src/components/ProfessorPage.js')
  const html = renderProfessorPage({
    report: {
      slugs: ['practica_test'],
      rows: [{ nia: 'STUDENT', exercises: { practica_test: { pct: 50, ok: 1, total: 2 } }, finalGrade: 50 }],
    },
    editor: {
      nia: 'STUDENT',
      slug: 'practica_test',
      json: '[{"detail":"result"}]',
      formValues: JSON.stringify({ field: '</textarea>', nested: { answer: 'submitted' } }, null, 2),
      error: '',
      saving: false,
    },
  })
  assert.match(html, /data-action="edit-progress" data-nia="STUDENT" data-slug="practica_test"/)
  assert.match(html, /50\.0%<\/button>/)
  assert.match(html, /data-role="progress-editor-form"/)
  assert.match(html, /id="progress-form-values" readonly/)
  assert.match(html, /&quot;answer&quot;: &quot;submitted&quot;/)
  assert.match(html, /&lt;\/textarea&gt;/)
})
