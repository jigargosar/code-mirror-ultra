/** Every color the app uses. Each one becomes a CSS variable with the same name, such as `--page`. */
export interface ThemeColors {
    page: string
    gutter: string
    panel: string
    raised: string
    border: string
    ink: string
    muted: string
    'line-number': string
    'active-line': string
    selection: string
    guide: string
    'guide-active': string
    normal: string
    insert: string
    visual: string
    error: string
    keyword: string
    string: string
    number: string
    type: string
    function: string
    property: string
    operator: string
    comment: string
}

export interface Theme {
    name: string
    colors: ThemeColors
}
