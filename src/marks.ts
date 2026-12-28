import {
    Decoration,
    MatchDecorator,
    ViewPlugin,
    WidgetType,
    type DecorationSet,
    type EditorView,
    type ViewUpdate,
} from '@codemirror/view'

class Swatch extends WidgetType {
    constructor(readonly color: string) {
        super()
    }
    eq(other: Swatch) {
        return other.color === this.color
    }
    toDOM() {
        const box = document.createElement('span')
        box.className = 'cm-swatch'
        box.style.backgroundColor = this.color
        return box
    }
}

const todo = Decoration.mark({ class: 'cm-todo' })
const colors = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|\b(?:rgb|hsl)a?\([^()]*\)/gi

const decorators = [
    new MatchDecorator({ regexp: /\b(?:TODO|FIXME)\b/g, decoration: todo }),
    new MatchDecorator({
        regexp: colors,
        decoration: ([color]) => Decoration.widget({ widget: new Swatch(color), side: -1 }),
    }),
]

/** Swatches beside colors, and marked TODO and FIXME words. */
export const marks = decorators.map((decorator) =>
    ViewPlugin.fromClass(
        class {
            decorations: DecorationSet
            constructor(view: EditorView) {
                this.decorations = decorator.createDeco(view)
            }
            update(update: ViewUpdate) {
                this.decorations = decorator.updateDeco(update, this.decorations)
            }
        },
        { decorations: (plugin) => plugin.decorations },
    ),
)
