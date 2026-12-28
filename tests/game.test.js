const assert = require('node:assert/strict')
const fs = require('node:fs')
const test = require('node:test')
const vm = require('node:vm')

const boardTiles = []
const boardSlots = []

function makeSlot(value = null) {
  const slot = {
    tile: null,
    querySelector(selector) {
      if (!this.tile) return null
      if (selector === '.dragme') return this.tile
      const match = selector.match(/data-val="(\d+)"/)
      return match && Number(match[1]) === Number(this.tile.getAttribute('data-val'))
        ? this.tile
        : null
    },
  }

  if (value !== null) {
    const tile = {
      parentElement: slot,
      textContent: String(value),
      value,
      getAttribute: () => String(tile.value),
      setAttribute(name, nextValue) {
        if (name === 'data-val') tile.value = Number(nextValue)
      },
      remove() {
        slot.tile = null
      },
    }
    slot.tile = tile
    boardTiles.push(tile)
  }

  return slot
}

function resetBoard(values) {
  boardTiles.length = 0
  boardSlots.length = 0
  values.forEach(value => boardSlots.push(makeSlot(value)))
}

const context = {
  boardSlots,
  document: {
    readyState: 'loading',
    addEventListener() {},
    querySelectorAll(selector) {
      if (selector === '.board .dragme:not(.ui-draggable-dragging)') return boardTiles
      if (selector === '.board .droppable') return boardSlots
      throw new Error(`Unexpected selector: ${selector}`)
    },
  },
  URLSearchParams,
  window: {location: {search: ''}},
}

vm.runInNewContext(fs.readFileSync('game.js', 'utf8'), context)

test('classic replacement tiles do not immediately repeat the placed value', () => {
  resetBoard([])
  context.Math = Object.create(Math)
  context.Math.random = () => 0
  assert.equal(vm.runInNewContext('nextTileValue()', context), 2)

  resetBoard([8, null])
  assert.equal(vm.runInNewContext('nextTileValue(2)', context), 4)
})

test('zen replacements match a tile with adjacent space', () => {
  resetBoard([32, null, 8, 16, 16, 16])
  context.window.location.search = '?mode=zen'
  context.Math.random = () => 0
  assert.equal(vm.runInNewContext('nextTileValue()', context), 32)
})

test('automatic placement prefers an empty slot beside a match', () => {
  resetBoard([null, null, 4, 4, 8, 4, 4, 4, 4])
  context.pickupTile = {getAttribute: () => '8'}

  assert.equal(vm.runInNewContext('findAutoDropTarget(pickupTile)', context), boardSlots[1])
})

test('adjacency does not wrap around board rows', () => {
  resetBoard([null, null, null, null, null, null])
  context.slot = boardSlots[2]

  assert.deepEqual(
    Array.from(vm.runInNewContext('getAdjacentSlots(slot)', context)),
    [boardSlots[1], boardSlots[5]],
  )
})

test('a placement can cascade through consecutive adjacent values', () => {
  resetBoard([2, 2, null, null, 4, null])
  context.scores = []
  context.effects = []

  const value = vm.runInNewContext(
    'updateScoreWith = value => scores.push(value); runMergeEffect = (sources, target, value) => effects.push([sources.map(source => source.value), boardSlots.indexOf(target.parentElement), value]); resolveCascades(boardSlots[1])',
    context,
  )

  assert.equal(value, 8)
  assert.equal(boardSlots[0].tile, null)
  assert.equal(boardSlots[4].tile, null)
  assert.deepEqual(context.scores, [4, 8])
  assert.equal(JSON.stringify(context.effects), '[[[2,4],1,8]]')
})

test('each matching placed value advances a combo merge', () => {
  resetBoard([2, 2, null, null, 2, null])
  context.scores = []
  context.effects = []

  const value = vm.runInNewContext(
    'updateScoreWith = value => scores.push(value); runMergeEffect = (sources, target, value) => effects.push([sources.map(source => source.value), value]); resolveCascades(boardSlots[1])',
    context,
  )

  assert.equal(value, 8)
  assert.equal(boardSlots[0].tile, null)
  assert.equal(boardSlots[4].tile, null)
  assert.deepEqual(context.scores, [4, 8])
  assert.equal(JSON.stringify(context.effects), '[[[2,2],8]]')
})

test('automatic placement returns no target when the board is full', () => {
  resetBoard([2, 4, 8, 16, 32, 64, 128, 256, 512])
  context.pickupTile = {getAttribute: () => '8'}

  assert.equal(vm.runInNewContext('findAutoDropTarget(pickupTile)', context), undefined)
})
