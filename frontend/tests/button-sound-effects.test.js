import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
import { createButtonEffectBus } from '../src/shared/soundEffects/buttonEffect.js'
const require = createRequire(import.meta.url), expo = createRequire(require.resolve('expo/package.json'))
// 실제 화면 콜백을 추출하여 입력 검사와 오디오 호출을 함께 검증한다.
function handler(file, name, values) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const ast = expo('@babel/core').parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
  let found
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'VariableDeclarator' && node.id.name === name) found = node.init
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit)
      else if (value && typeof value === 'object') visit(value)
    }
  }
  visit(ast); assert.ok(found, name)
  return new Function(...Object.keys(values), 'return (' + source.slice(found.start, found.end) + ')')(...Object.values(values))
}
test('생성·초대 발송·초대 수락만 클릭음을 허용한다', () => {
  const bus = createButtonEffectBus(), sounds = []
  bus.attach(name => sounds.push(name))
  for (const action of ['diary-create', 'invite-send', 'invite-accept', 'back', 'close', 'tab', 'edit', 'save', 'login', undefined]) bus.confirm(action)
  assert.deepEqual(sounds, ['button-click', 'button-click', 'button-click'])
})
test('오래된 cleanup과 오디오 실패가 확정 동작을 방해하지 않는다', async () => {
  const bus = createButtonEffectBus(), sounds = []
  const old = bus.attach(() => sounds.push('old'))
  const detach = bus.attach(name => { sounds.push(name); return Promise.reject(Error('audio')) })
  old(); bus.confirm('invite-send')
  await new Promise(resolve => setImmediate(resolve))
  detach(); bus.confirm('invite-send')
  bus.attach(() => { throw Error('audio') })
  assert.doesNotThrow(() => bus.confirm('diary-create'))
  assert.deepEqual(sounds, ['button-click'])
})
function creation(overrides = {}) {
  const sounds = [], submits = []
  const values = { disabled: false, submitting: { current: false }, submitted: { current: false }, title: '일기', editing: false, pageCount: 1,
    DIARY_PAGE_LIMIT: 100, DIARY_PAGE_LIMIT_MESSAGE: 'limit', setSection() {}, setError() {}, sectionsTemplateConfig: () => ({}), chosenSections: [], orientation: 'portrait',
    buttonEffects: { confirm: name => sounds.push(name) }, cover: { color: 'white', pattern: { type: 'none' } }, paperAppearance: {}, scope: 'all', usingPdf: false,
    onSubmit: async data => { submits.push(data); return 'test failure' }, ...overrides }
  return { run: handler('diary/components/DiaryCreateModal.js', 'onSave', values), sounds, submits }
}
test('생성 최종 확정만 울리고 수정·잘못된 입력·비활성·중복 제출은 조용하다', async () => {
  const valid = creation(); await valid.run()
  assert.deepEqual(valid.sounds, ['diary-create']); assert.equal(valid.submits.length, 1)
  for (const state of [{ editing: true }, { title: ' ' }, { pageCount: 101 }, { disabled: true }, { submitting: { current: true } }, { sectionsTemplateConfig() { throw Error('invalid') } }]) {
    const f = creation(state); await f.run(); assert.deepEqual(f.sounds, [])
  }
})
function sharing(name, overrides = {}) {
  const sounds = [], actions = []
  const values = { busy: false, running: { current: false }, isFull: false, emailReady: true, nicknameReady: true, editingProfile: false, blockedAcknowledged: false,
    diary: { id: 'd' }, invite: { inviteId: 'i' }, inviteEmail: 'test@example.com', nickname: '친구', draftPhoto: null, dismissInput() {},
    buttonEffects: { confirm: value => sounds.push(value) },
    runtime: { sendEmailInvite: () => actions.push('send'), accept: () => actions.push('accept'), updateProfile: () => actions.push('update') }, run: action => action(), ...overrides }
  return { run: handler('sharing/SharingHub.js', name, values), sounds, actions }
}
test('초대 보내기는 처리 중·정원 초과·이메일 오류에 울리지 않는다', () => {
  const valid = sharing('sendEmail'); valid.run()
  assert.deepEqual(valid.sounds, ['invite-send']); assert.deepEqual(valid.actions, ['send'])
  for (const state of [{ busy: true }, { running: { current: true } }, { isFull: true }, { emailReady: false }]) {
    const f = sharing('sendEmail', state); f.run(); assert.deepEqual(f.sounds, []); assert.deepEqual(f.actions, [])
  }
})
test('최종 수락만 울리고 프로필 수정·입력 오류·중복 제출은 조용하다', () => {
  const valid = sharing('submitParticipation'); valid.run()
  assert.deepEqual(valid.sounds, ['invite-accept']); assert.deepEqual(valid.actions, ['accept'])
  for (const state of [{ editingProfile: true }, { nicknameReady: false }, { busy: true }, { running: { current: true } }]) {
    const f = sharing('submitParticipation', state); f.run(); assert.deepEqual(f.sounds, [])
  }
})
test('공통 버튼·네비게이션·편집 도구에는 자동 클릭음 연결이 없다', () => {
  const root = new URL('../src/', import.meta.url), used = []
  function scan(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const path = new URL(item.name + (item.isDirectory() ? '/' : ''), dir)
      if (item.isDirectory()) scan(path)
      else if (item.name.endsWith('.js')) {
        const source = readFileSync(path, 'utf8')
        assert.doesNotMatch(source, /SoundPressable/)
        if (/buttonEffects\.confirm\(/.test(source)) used.push(path.href.slice(root.href.length))
      }
    }
  }
  scan(root)
  assert.deepEqual(used.sort(), ['diary/components/DiaryCreateModal.js', 'sharing/SharingHub.js'])
})
