/** Apart, zodat de tekenmodule pas laadt als hij nodig is. */
export const canShowFigure = (): boolean => typeof DecompressionStream !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined'
