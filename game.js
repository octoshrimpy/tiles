function ready(fn) {
  if (document.readyState !== 'loading') {
    fn()
  } else {
    document.addEventListener('DOMContentLoaded', fn)
  }
}
ready(run)

const droppable = '.droppable'
const draggingSelector = '.dragme'
const boardColumns = 3
let checkMovesTimeout
let lastTouchedTile
let lastTouchTime = 0

function run() {
  if (isZenMode()) {
    document.title = 'Zen - Tiles'
    document.querySelector('.restart a').href = '?mode=zen'
  }

  jQuery.fn.visible = function() {
    return this.css('visibility', 'visible')
  }

  jQuery.fn.invisible = function() {
    return this.css('visibility', 'hidden')
  }

  createDroppable($(droppable))
  
  addMore(3)
}

function createDroppable($droppableObj) {
  $droppableObj.each(function() {
    $(this).droppable({
      accept: draggingSelector,
      activeClass: 'droppable-highlight',
      drop: function(event, ui) {
        addToDroppable(event, ui)
        $droppableObj.each(function() {
          $(this).removeClass('droppable-highlight')
          $(this).removeClass('drag-within')
        })
      },
      over: function() {
        $(this).addClass('drag-within')
      },
      out: function() {
        $(this).removeClass('drag-within')
      },
      tolerance: 'pointer'
    })
  })
}

// Compute nearest lower power of 2 for n in [1, 2**31-1]:
// https://stackoverflow.com/a/42799104
function nearestPowerOf2(n) {
  return 1 << 31 - Math.clz32(n)
}

function addToDroppable(event, ui) {
  const droppableContainer = event.target
  const $item = ui.draggable
  const item = $item[0]

  if (!item.parentElement.classList.contains('source')) return
  if (droppableContainer.querySelector('.dragme')) return

  const dataVal = Number(item.getAttribute('data-val'))
  item.after(document.createElement('temp'))
  $item.detach().appendTo(droppableContainer)

  updateScoreWith(dataVal)
  resolveCascades(droppableContainer)
  addMore(1, document.querySelector('temp'), dataVal)

  clearTimeout(checkMovesTimeout)
  checkMovesTimeout = setTimeout(checkMoves)
}

function resolveCascades(slot) {
  const tile = slot.querySelector('.dragme')
  let value = Number(tile.getAttribute('data-val'))
  const placedValue = value
  let matchingNeighbor
  const matchingTiles = []

  while ((matchingNeighbor = getAdjacentSlots(slot)
    .find(neighbor => {
      const neighborTile = neighbor.querySelector('.dragme')
      const neighborValue = Number(neighborTile?.getAttribute('data-val'))
      return !matchingTiles.includes(neighborTile)
        && (neighborValue === value || neighborValue === placedValue)
    }))) {
    const matchingTile = matchingNeighbor.querySelector('.dragme')
    matchingTiles.push(matchingTile)
    value *= 2
    updateScoreWith(value)
  }

  if (matchingTiles.length > 0) {
    runMergeEffect(matchingTiles, tile, value)
    matchingTiles.forEach(matchingTile => matchingTile.remove())
    tile.setAttribute('data-val', value)
    tile.textContent = formatTileValue(value)
  }

  return value
}

function getAdjacentSlots(slot) {
  const slots = Array.from(document.querySelectorAll('.board .droppable'))
  const index = slots.indexOf(slot)
  if (index < 0) return []

  const row = Math.floor(index / boardColumns)
  const column = index % boardColumns
  return [
    row > 0 && slots[index - boardColumns],
    column > 0 && slots[index - 1],
    column < boardColumns - 1 && slots[index + 1],
    index + boardColumns < slots.length && slots[index + boardColumns],
  ].filter(Boolean)
}

function formatTileValue(value) {
  if (value > 9999) {
    return `${nearestPowerOf2(value.toString().slice(0, -3))}k`
  }
  return value
}

function updateScoreWith(val) {
  const scoreElm = document.querySelector('.score')
  const finalScoreElm = document.querySelector('.final_score .points')
  const newScore = Number(scoreElm.textContent.replaceAll(',', '')) + val
  scoreElm.textContent = newScore.toLocaleString()
  finalScoreElm.textContent = newScore.toLocaleString()
}

function runMergeEffect(sourceTiles, targetTile, nextValue) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const targetRect = targetTile.getBoundingClientRect()
  const receiver = targetTile.cloneNode(true)
  const sourceRects = sourceTiles.map(tile => tile.getBoundingClientRect())
  const averageSourceX = sourceRects.reduce((sum, rect) => sum + rect.left, 0) / sourceRects.length
  const averageSourceY = sourceRects.reduce((sum, rect) => sum + rect.top, 0) / sourceRects.length
  const meetX = (averageSourceX - targetRect.left) * .12
  const meetY = (averageSourceY - targetRect.top) * .12
  const level = Math.min(Math.log2(nextValue), 10)
  const bounceScale = 1.08 + Math.min((sourceTiles.length - 1) * .07 + level * .01, .35)
  const bounceDepth = 30 + (sourceTiles.length - 1) * 18 + level * 3
  const peakHold = Math.min((sourceTiles.length - 1) * 35 + Math.max(level - 4, 0) * 8, 180)
  const ghosts = sourceTiles.map((sourceTile, index) => {
    const sourceRect = sourceRects[index]
    const mergeX = targetRect.left - sourceRect.left
    const mergeY = targetRect.top - sourceRect.top
    const ghost = sourceTile.cloneNode(true)

    ghost.className = `dragme merge-ghost ${index === sourceTiles.length - 1 ? 'merge-survivor' : 'merge-absorbed'}`
    ghost.setAttribute('aria-hidden', 'true')
    Object.assign(ghost.style, {
      left: `${sourceRect.left}px`,
      top: `${sourceRect.top}px`,
      width: `${sourceRect.width}px`,
      height: `${sourceRect.height}px`,
    })
    ghost.style.setProperty('--merge-x', `${mergeX + meetX}px`)
    ghost.style.setProperty('--merge-y', `${mergeY + meetY}px`)
    ghost.style.setProperty('--settle-x', `${mergeX}px`)
    ghost.style.setProperty('--settle-y', `${mergeY}px`)
    ghost.style.setProperty('--move-rotation', `${Math.sign(mergeX) * 3}deg`)
    ghost.style.setProperty('--bounce-scale', bounceScale)
    ghost.style.setProperty('--bounce-depth', `${bounceDepth}px`)
    return ghost
  })
  const survivor = ghosts.at(-1)

  receiver.className = 'dragme merge-receiver'
  receiver.setAttribute('aria-hidden', 'true')
  Object.assign(receiver.style, {
    left: `${targetRect.left}px`,
    top: `${targetRect.top}px`,
    width: `${targetRect.width}px`,
    height: `${targetRect.height}px`,
    visibility: 'visible',
  })
  receiver.style.setProperty('--meet-x', `${meetX}px`)
  receiver.style.setProperty('--meet-y', `${meetY}px`)
  receiver.style.setProperty('--move-rotation', `${Math.sign(meetX) * 2}deg`)

  targetTile.classList.add('merge-pending')
  const parent = targetTile.parentElement
  const colors = ['var(--accent)', 'var(--blue)', 'var(--sage)']
  const impactColors = ['var(--accent-hover)', 'var(--amber)', 'var(--text)']
  const baseDistance = Math.min(targetRect.width * .32, 42)
  const particleCount = 8 + Math.min((sourceTiles.length - 1) * 4, 12)
  const particles = Array.from({length: particleCount}, (_, index) => {
    const angle = (Math.PI * 2 * index / particleCount) - (Math.PI / 2)
    const distance = baseDistance + (index % 2) * 8
    const particle = document.createElement('i')
    particle.className = 'merge-particle'
    particle.style.setProperty('--particle-x', `${Math.cos(angle) * distance}px`)
    particle.style.setProperty('--particle-y', `${Math.sin(angle) * distance}px`)
    particle.style.setProperty('--particle-color', colors[index % colors.length])
    return particle
  })
  const impactCount = Math.min(6 + sourceTiles.length * 4, 22)
  const impactTravel = Math.min(18 + bounceDepth * .25, 38)
  const impactParticles = bounceDepth >= 42
    ? Array.from({length: impactCount}, (_, index) => {
      const angle = Math.PI * 2 * index / impactCount
      const xDirection = Math.cos(angle)
      const yDirection = Math.sin(angle)
      const edgeDistance = Math.min(
        targetRect.width / 2 / Math.max(Math.abs(xDirection), .001),
        targetRect.height / 2 / Math.max(Math.abs(yDirection), .001)
      )
      const startDistance = edgeDistance + 7
      const endDistance = startDistance + impactTravel + index % 2 * 6
      const particle = document.createElement('i')
      particle.className = 'impact-particle'
      particle.style.setProperty('--impact-start-x', `${xDirection * startDistance}px`)
      particle.style.setProperty('--impact-start-y', `${yDirection * startDistance}px`)
      particle.style.setProperty('--impact-x', `${xDirection * endDistance}px`)
      particle.style.setProperty('--impact-y', `${yDirection * endDistance}px`)
      particle.style.setProperty('--particle-color', impactColors[index % impactColors.length])
      particle.style.setProperty('--peak-hold', `${peakHold}ms`)
      particle.style.left = `${targetRect.left + targetRect.width / 2}px`
      particle.style.top = `${targetRect.top + targetRect.height / 2}px`
      return particle
    })
    : []

  ghosts.forEach(ghost => document.body.append(ghost))
  document.body.append(receiver)
  particles.forEach(particle => parent.append(particle))
  impactParticles.forEach(particle => document.body.append(particle))

  const survivorRect = sourceRects.at(-1)
  const settleX = targetRect.left - survivorRect.left
  const settleY = targetRect.top - survivorRect.top
  const moveRotation = Math.sign(settleX) * 3
  const totalDuration = 600 + peakHold
  const survivorFrames = [
    {offset: 0, opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0) scale(1)', easing: 'ease-in-out'},
    {offset: 252 / totalDuration, opacity: 1, transform: `translate3d(${settleX + meetX}px, ${settleY + meetY}px, 0) rotate(${moveRotation}deg) scale(.98)`, easing: 'ease-in-out'},
    {offset: 360 / totalDuration, opacity: 1, transform: `translate3d(${settleX}px, ${settleY}px, ${bounceDepth * .92}px) rotate(0) scale(${bounceScale * .985})`, easing: 'cubic-bezier(.2, .8, .35, 1)'},
    {offset: 384 / totalDuration, opacity: 1, transform: `translate3d(${settleX}px, ${settleY}px, ${bounceDepth}px) rotate(0) scale(${bounceScale})`, easing: 'ease-in-out'},
    ...(peakHold > 0 ? [{offset: (384 + peakHold) / totalDuration, opacity: 1, transform: `translate3d(${settleX}px, ${settleY}px, ${bounceDepth * .94}px) rotate(0) scale(${bounceScale * .99})`, easing: 'ease-in'}] : []),
    {offset: (480 + peakHold) / totalDuration, opacity: 1, transform: `translate3d(${settleX}px, ${settleY}px, 0) rotate(0) scale(.97)`, easing: 'ease-out'},
    {offset: (552 + peakHold) / totalDuration, opacity: 1, transform: `translate3d(${settleX}px, ${settleY}px, 0) rotate(0) scale(1)`, easing: 'ease-out'},
    {offset: 1, opacity: 1, transform: `translate3d(${settleX}px, ${settleY}px, 0) rotate(0) scale(1)`},
  ]
  survivor.animate(survivorFrames, {
    delay: 250,
    duration: totalDuration,
    fill: 'forwards',
  })

  window.setTimeout(() => {
    survivor.setAttribute('data-val', nextValue)
    survivor.textContent = formatTileValue(nextValue)
  }, 500)

  window.setTimeout(() => {
    ghosts.forEach(ghost => ghost.remove())
    receiver.remove()
    particles.forEach(particle => particle.remove())
    targetTile.classList.remove('merge-pending')
  }, 970 + peakHold)
  window.setTimeout(() => impactParticles.forEach(particle => particle.remove()), 1230 + peakHold)
}

function checkDrops(dragElm) {
  let dropsAvailable = 0
  document.querySelectorAll(droppable).forEach((elm) => {
    $(elm).droppable('disable')
    if (dragElm.parentElement.classList.contains('source') && !elm.querySelector('.dragme')) {
      $(elm).droppable('enable')
      dropsAvailable += 1
    }
  })

  return dropsAvailable
}

function createDraggable(selector, parentObj) {
  $(selector, parentObj).draggable({
    appendTo: 'body',
    helper: 'clone',
    start: function(event, ui) {
      if (!this.parentElement.classList.contains('source')) return false

      const itemRect = this.getBoundingClientRect()
      const slotRect = document.querySelector(droppable).getBoundingClientRect()
      const itemStyle = window.getComputedStyle(this)
      const targetWidth = slotRect.width - parseFloat(itemStyle.marginLeft) - parseFloat(itemStyle.marginRight)
      const targetHeight = slotRect.height - parseFloat(itemStyle.marginTop) - parseFloat(itemStyle.marginBottom)

      ui.helper.css({
        'height': itemRect.height,
        'width': itemRect.width,
        '--drag-height': `${targetHeight}px`,
        '--drag-width': `${targetWidth}px`,
        '--drag-shift-x': `${(itemRect.width - targetWidth) / 2}px`,
        '--drag-shift-y': `${(itemRect.height - targetHeight) / 2}px`,
        '--drag-rotation': '0deg',
      })
      window.requestAnimationFrame(() => ui.helper.addClass('drag-preview'))
      this.dragSource = this.parentElement
      $(this)
        .invisible()
        .addClass('revert-to-me')
      $(this).parent().addClass('dragging-child')
      checkDrops(this)
    },
    drag: function(event, ui) {
      const movement = event.pageX - (this.lastDragX ?? event.pageX)
      ui.helper.css('--drag-rotation', `${Math.max(-4, Math.min(4, movement * .12))}deg`)
      this.lastDragX = event.pageX
    },
    stop: function(event, ui) {
      const item = this
      const $item = $(item)
      const source = item.dragSource
      const finish = () => {
        $item.visible().removeClass('revert-to-me')
        $(source).removeClass('dragging-child')
        delete item.dragSource
        delete item.lastDragX
      }

      if (item.parentElement !== source) {
        finish()
        return
      }

      const helperRect = ui.helper[0].getBoundingClientRect()
      const sourceRect = item.getBoundingClientRect()
      const returnTile = ui.helper[0].cloneNode(true)
      returnTile.classList.remove('drag-preview', 'ui-draggable-dragging')
      returnTile.classList.add('drag-return')
      returnTile.setAttribute('aria-hidden', 'true')
      returnTile.removeAttribute('style')
      Object.assign(returnTile.style, {
        left: `${helperRect.left}px`,
        top: `${helperRect.top}px`,
        width: `${helperRect.width}px`,
        height: `${helperRect.height}px`,
        transform: `rotate(${Math.sign(sourceRect.left - helperRect.left) * 3}deg)`,
      })
      document.body.append(returnTile)
      void returnTile.offsetWidth

      let returned = false
      const finishReturn = () => {
        if (returned) return
        returned = true
        returnTile.remove()
        finish()
      }
      returnTile.addEventListener('transitionend', finishReturn, {once: true})
      window.requestAnimationFrame(() => Object.assign(returnTile.style, {
        left: `${sourceRect.left}px`,
        top: `${sourceRect.top}px`,
        width: `${sourceRect.width}px`,
        height: `${sourceRect.height}px`,
        transform: 'rotate(0deg)',
      }))
      window.setTimeout(finishReturn, 300)
    }
  })
}

function addMore(count = 1, insertAfter = null, previousValue = null) {
  const source = document.querySelector('.source')

  for (let iter = 0; iter < count; iter++) {
    const value = nextTileValue(previousValue)

    const newElm = document.createElement('div')
    newElm.classList.add('dragme', 'is-silver', 'is-text-midnight')
    newElm.setAttribute('data-val', value)
    newElm.textContent = value
    newElm.addEventListener('dblclick', () => autoPlaceTile(newElm))
    newElm.addEventListener('touchstart', event => handlePickupTouch(event, newElm))

    if (insertAfter) {
      insertAfter.replaceWith(newElm)
    } else {
      source.append(newElm)
    }
  }

  createDraggable(draggingSelector, $('.source'))
}

function handlePickupTouch(event, tile) {
  const now = Date.now()
  if (lastTouchedTile === tile && now - lastTouchTime < 400) {
    event.preventDefault()
    lastTouchedTile = null
    autoPlaceTile(tile)
    return
  }

  lastTouchedTile = tile
  lastTouchTime = now
}

function autoPlaceTile(tile) {
  if (!tile.parentElement.classList.contains('source')) return

  const target = findAutoDropTarget(tile)
  if (!target) {
    tile.classList.remove('pickup-shake')
    void tile.offsetWidth
    tile.classList.add('pickup-shake')
    return
  }

  addToDroppable({target}, {draggable: $(tile)})
}

function findAutoDropTarget(tile) {
  const value = tile.getAttribute('data-val')
  const emptySlots = Array.from(document.querySelectorAll('.board .droppable'))
    .filter(slot => !slot.querySelector('.dragme'))
  return emptySlots.find(slot => getAdjacentSlots(slot)
    .some(neighbor => neighbor.querySelector(`.dragme[data-val="${value}"]`)))
    || emptySlots[0]
}

function nextTileValue(previousValue = null) {
  if (!isZenMode()) return randomPowerOfTwo(previousValue)

  const boardTiles = Array.from(document.querySelectorAll('.board .dragme:not(.ui-draggable-dragging)'))
  if (boardTiles.length === 0) return randomPowerOfTwo()

  const productiveTiles = boardTiles.filter(tile => getAdjacentSlots(tile.parentElement)
    .some(slot => !slot.querySelector('.dragme')))
  const candidates = productiveTiles.length > 0 ? productiveTiles : boardTiles
  const matchingTile = candidates[Math.floor(Math.random() * candidates.length)]
  return Number(matchingTile.getAttribute('data-val'))
}

function isZenMode() {
  return new URLSearchParams(window.location.search).get('mode') === 'zen'
}

function randomPowerOfTwo(exclude = null, min = 1, max = 10) {
  const values = Array.from({length: max - min + 1}, (_, index) => 2 ** (index + min))
    .filter(value => value !== Number(exclude))
  return values[Math.floor(Math.random() * values.length)]
}

function checkMoves() {
  const hasEmptySlot = Array.from(document.querySelectorAll('.board .droppable'))
    .some(slot => !slot.querySelector('.dragme'))
  if (!hasEmptySlot) {
    gameEnded()
  }
}

function gameEnded() {
  document.querySelector('.restart_wrap').classList.add('show')
}
