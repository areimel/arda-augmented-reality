// AR Position Control Functions
// Handles 3D object positioning for wall, flat and card orientations

export interface ObjectWrapperElement extends HTMLElement {
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
}

export interface ControlsContainer extends HTMLElement {
  setAttribute: (name: string, value: string) => void;
}

export type ViewType = 'wall' | 'flat' | 'card';

const VIEW_TYPES: readonly ViewType[] = ['wall', 'flat', 'card'];

// Fallback rotations used by the URL override when the wrapper has no data attribute
const DEFAULT_ROTATIONS: Record<ViewType, string> = {
  wall: '0 0 0',
  flat: '90 0 0',
  card: '0 0 0',
};

function updateButtonVisibility(viewType: ViewType): void {
  const controlsContainer = document.querySelector('.controls') as ControlsContainer | null;
  controlsContainer?.setAttribute('data-current-rotation', viewType);
}

/**
 * Set up position controls for 3D objects based on wall/flat/card orientations
 */
export function positionSet(): void {
  const objectWrapper = document.querySelector('#objectWrapper') as ObjectWrapperElement | null;

  if (!objectWrapper) {
    console.warn('Object wrapper element not found');
    return;
  }

  /**
   * Updates #objectWrapper element based on its data-{viewType}-* attributes
   */
  function updateObjectWrapperSettings(viewType: ViewType): void {
    const rotation = objectWrapper!.getAttribute(`data-${viewType}-rotation`);
    const position = objectWrapper!.getAttribute(`data-${viewType}-position`);
    if (rotation) objectWrapper!.setAttribute('rotation', rotation);
    if (position) objectWrapper!.setAttribute('position', position);
    updateButtonVisibility(viewType);
  }

  // Event listeners (card button is optional)
  VIEW_TYPES.forEach((viewType) => {
    const button = document.querySelector(`.controlButton[data-control-button="${viewType}"]`) as HTMLElement | null;
    button?.addEventListener('click', function() {
      console.log(`controlButton${viewType[0].toUpperCase()}${viewType.slice(1)} click`);
      objectWrapper.setAttribute('data-rotation-setting', viewType);
      updateObjectWrapperSettings(viewType);
    });
  });

  // Initialize button visibility based on initial rotation setting
  const initialSetting = objectWrapper.getAttribute('data-rotation-setting') as ViewType || 'flat';
  updateButtonVisibility(initialSetting);
}

/**
 * Check URL parameters for position setting and apply them
 */
export function checkUrlPosition(): void {
  const params = new URLSearchParams(window.location.search);
  const position = params.get('position') as ViewType | null;
  const objectWrapper = document.querySelector('#objectWrapper') as ObjectWrapperElement | null;

  if (position && VIEW_TYPES.includes(position)) {
    console.log(`URL position: ${position}`);
    objectWrapper?.setAttribute('data-rotation-setting', position);
    objectWrapper?.setAttribute('rotation', objectWrapper.getAttribute(`data-${position}-rotation`) || DEFAULT_ROTATIONS[position]);
    updateButtonVisibility(position);
  }
}

/**
 * Initialize AR position functions when DOM is ready
 */
export function initializeArFunctions(): void {
  checkUrlPosition();
  positionSet();
}

// Auto-initialize when DOM is loaded (for backward compatibility)
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', initializeArFunctions);
}