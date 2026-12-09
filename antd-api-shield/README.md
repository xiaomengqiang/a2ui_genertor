# antd API 屏蔽清单（按组件拆分索引）

> 本目录是 [antd-api-shield-analysis.md](../antd-api-shield-analysis.md) 按组件拆分的独立文件集，每个组件一份，便于落到 `references/component/{Name}.md` 的 Don'ts 段。

## 组件文件清单

- [Anchor](Anchor.md)
- [Badge](Badge.md)
- [Breadcrumb](Breadcrumb.md)
- [Button](Button.md)
- [Carousel](Carousel.md)
- [Cascader](Cascader.md)
- [Checkbox](Checkbox.md)
- [CheckboxGroup](CheckboxGroup.md)
- [Collapse](Collapse.md)
- [ColorPicker](ColorPicker.md)
- [DatePicker](DatePicker.md)
- [Divider](Divider.md)
- [Drawer](Drawer.md)
- [Dropdown](Dropdown.md)
- [Empty](Empty.md)
- [Input](Input.md)
- [InputNumber](InputNumber.md)
- [Menu](Menu.md)
- [Message](Message.md)
- [Modal](Modal.md)
- [Notification](Notification.md)
- [Pagination](Pagination.md)
- [Popover](Popover.md)
- [Progress](Progress.md)
- [RadioGroup](RadioGroup.md)
- [Rate](Rate.md)
- [Segmented](Segmented.md)
- [Select](Select.md)
- [Slider](Slider.md)
- [Spin](Spin.md)
- [Steps](Steps.md)
- [Switch](Switch.md)
- [Table](Table.md)
- [Tabs](Tabs.md)
- [Tag](Tag.md)
- [TextArea](TextArea.md)
- [Timeline](Timeline.md)
- [TimePicker](TimePicker.md)
- [Tooltip](Tooltip.md)
- [Tree](Tree.md)
- [TreeSelect](TreeSelect.md)

## 一、总览与判定标准（原文）

> **目的**：ict-coder 用 antd 5.29.3 生成页面原型，之后 umd-to-eview-react 把它转成 `@nce/eview-react` 工程。两个组件库 API 有差异，**无法转换到 eview-react 的 antd API/场景必须在 ict-coder 生成阶段就屏蔽**，避免产出不可迁移的代码。
>
> **判定标准**（满足任一即屏蔽）：
> 1. eview-react 完全没有该 prop 对应，且无法用其他 prop 组合实现
> 2. 语义不可桥接（默认值反转、参数顺序反转导致的静默 bug、回调签名本质不同）
> 3. API 形态无法转换（如命令式 `message.xxx()` → 渲染式）
> 4. 整组件 eview 无对应 → 所有 antd 特有 API 屏蔽，建议整组件禁用
>
> 数据来源：ict-coder `references/component/*.md`（antd spec + 现有规则）、umd-to-eview-react `references/components/*.md`（eview API）、umd-to-eview-react `references/component-mapping.md`（映射总表）。

---

## 一、总览表

| antd 组件 | eview-react 对应 | 整组件屏蔽 | 关键高危项 |
|---|---|---|---|
| Button | Button | 否 | `htmlType`/`ghost`/`loading`/`type="dashed"`/`type="link"`/纯图标 Button |
| Tag | Tag（@/shared 包壳） | 否 | `CheckableTag`/`closeIcon`/`bordered` |
| Badge | Badge | 否 | `color`/`size`/`status="processing"` |
| Divider | Divider | 否 | `orientationMargin`/`plain`/`variant` |
| Progress | **无对应（手写最小集）** | **是** | 整组件无 eview 导出，仅手写 line+percent+status |
| Empty | Empty | 否 | `image`/`imageStyle`/`PRESENTED_IMAGE_*` |
| Carousel | Carousel | 否 | `initialSlide`/`beforeChange`/`effect`/`slickGoTo`；**`hasArrows` 默认值反转** |
| Input | TextField（@/shared） | 否 | `allowClear`/`onPressEnter`/`addonAfter`/`showCount`/`status`/`variant` |
| TextArea | TextArea（@/shared） | 否 | `autoSize`/`allowClear`/`onPressEnter`/`status`/`variant` |
| InputNumber | Spinner（@/shared） | 否 | `controls`/`formatter`/`parser`/`size`；onChange 只在有效值触发须配 `onInputError` |
| Select | Select/InputSelect/MultipleSelect（@/shared） | 否 | `mode="tags"` 新建能力丢失/`tagRender`/`optionRender`/`loading`/`fieldNames` |
| Slider | DragInput | 否 | `step`/`marks`/`tooltip`/`vertical`/`reverse`；value 永远数组/`displayInput` 默认 true |
| Rate | Rating | 否 | **`onChange`→`onClick`**/`allowClear`/`characterRender`/`tooltips` |
| Switch | Toggle | 否 | `loading`/`size`/`onClick` |
| Checkbox | Checkbox | 否 | `autoFocus`；onChange 签名不同（首参 value，次参 checked） |
| CheckboxGroup | CheckboxGroup | 否 | 单项 `disabled`/children 嵌套形态 |
| RadioGroup | RadioGroup（默认导入） | 否 | `optionType="button"`/`Radio.Button`/`size`/children 嵌套 |
| Segmented | SelectCard（导出名非 Segmented） | 否 | `block`/`vertical`/`size`/`options[].icon` 须并入 text |
| Cascader | Cascader（@/shared 手写） | 否 | 手写件近乎完全对标 antd，仅 `virtual`/`listHeight`/`tagRender` 未实现 |
| TreeSelect | TreeSelector（@/shared） | 否 | `labelInValue`/对象数组 value/`treeCheckStrictly`/`showCheckedStrategy`/`fieldNames`/受控 expandedKeys；**多选受控回填高风险** |
| ColorPicker | **无对应** | **是** | 整组件无 eview 导出 |
| DatePicker | DatePicker（@/shared） | 否 | **onChange 参数顺序反转**/value dayjs→Date/`format` 须整体替换/`disabledDate` 复杂逻辑/RangePicker JSX 须改/`ranges`/`separator` |
| TimePicker | TimePicker（@/shared） | 否 | value dayjs→数字数组/`allowClear`/`open`/`disabledTime`/`hourStep` 等；format 须小写 |
| Anchor | **无对应** | **是** | 整组件无 eview 导出 |
| Pagination | Paging | 否 | `itemRender`/`hideOnSinglePage`/`size`/`responsive`/`align` |
| Steps | Steps（非包壳） | 否 | `type="inline"/"navigation"/"primary"`/`percent`/`initial`/`progressDot`；**`labelPlacement` 默认值反转** |
| Tabs | Tab/TabItem | 否 | `type="editable-card"/"line-card"`/`size`/`centered`/`tabBarExtraContent`/`animated`；**`draggable` 默认 true**/onClick 非 onChange |
| Breadcrumb | Crumbs（@/shared） | 否 | `items[].menu`/`itemRender`/每项 onClick；`separator`→`seprator`（拼错）/`href`→`url` |
| Table | Table（@/shared 唯一映射） | 否 | render 取 `row.rawData`/默认排序斑马纹宽度反转坑/禁列 filters/合并单元格/summary/sticky/rowClassName/全列 width/左右同 fixed |
| Tree | Tree（非包壳） | 否 | 字段 `id`/`text`（禁 `key`/`title`/`fieldNames`）/`showLine`/`titleRender`/`filterTreeNode`/`treeDataSimpleMode`；**`enableMultiSelect` 默认 true** |
| Collapse | Panel/PanelItem | **是（ict-coder 已 banned）** | 语义反转密集（accordion/onChange/expanded），用原生 HTML+CSS |
| Menu | Accordion（@/shared）/手写 | horizontal 屏蔽 | **`mode="horizontal"` 整场景屏蔽**/字段 `value`/`title`/`selectedValue` 单 string/`inlineCollapsed` 语义反转/必加 `hideTitleBar`+`hideIcons` |
| Dropdown | DropDown | 否 | **多级子菜单（children 嵌套）**/trigger 数组/`open` 受控/选值用途/`context` 右键/`danger`/`placement="left"` CSS bug |
| Timeline | Timeline（@/shared 手写兼容件） | 否 | 近零改动，`color` 限预设四色或合法 CSS 色值 |
| Modal | Dialog / MessageDialog | 否 | `modalRender`/`forceRender`/`afterOpenChange`/`closeIcon`/`getContainer` 函数/`Modal.useModal()`/`destroyAll`/instance.update/close/`styles` 分区 |
| Drawer | Drawer | 否 | `extra`/`push`/`size`/`loading`/`footer`（须自写）/`autoFocus`/`keyboard`/`getContainer` 函数/`styles` 分区 |
| Popover | TipBox | 否 | `trigger="contextMenu"`/`open` 受控/`mouseEnterDelay`/`overlayStyle` 分区/`getPopupContainer`/`align` |
| Tooltip | TipBox | 否 | `color`/`trigger="contextMenu"`/`open` 受控/`mouseEnterDelay`/`overlayStyle` 分区 |
| Spin | Loading | 否 | `size`/`delay`/`percent`/`wrapperClassName` |
| Notification | DivMessage | 否 | `placement`/`top`/`bottom`/`stack`/`maxCount`/`pauseOnHover`/`onClick`/`useNotification()`/`destroy()`/`config()` |
| Message | DivMessage | 否 | **`message.info()`→`type="default"`/`message.warning()`→`type="warn"`**/key 替换链式/`useMessage()`/`destroy()`/`config()`/`maxCount`/`top` |

**整组件建议屏蔽**（eview 无对应导出，生成阶段禁用）：
- **Progress** — 仅手写最小集（line + `percent` + `status('normal'|'success'|'error')`）
- **ColorPicker** — 无任何对应，改用原生 `<input type="color">` 或业务手写
- **Anchor** — 无对应，改用原生 `<a href="#id">` + scrollIntoView
- **Collapse** — ict-coder 已 banned（语义反转密集），用原生 HTML+CSS；eview Panel 仅作迁移目标
- **Menu `mode="horizontal"`** — 整场景屏蔽（eview 无横向菜单），用原生 HTML+CSS 手写头部导航

---



## 横切类与落地建议（原文）

## 三、横切类：默认值反向坑（生成阶段必须显式声明）

这些是 antd 默认值与 eview 默认值相反的项，迁移时若不显式写会导致静默视觉 bug：

| 组件 | antd 默认 | eview 默认 | 生成阶段强制 |
|---|---|---|---|
| Carousel | `arrows` 默认 false | `hasArrows` 默认 true | 未写 arrows 时必须补 `hasArrows={false}` |
| Table | 无斑马纹 | `enableZebraCrossing` 默认 true | 未显式开斑马纹须 `enableZebraCrossing={false}` |
| Table | 排序按 sorter 决定 | `allowSort` 默认 true | 非排序列必须显式 `allowSort:false` |
| Table | columns 静态 | `enableColumnCompareUpdate` 默认 false | columns 会变须显式 `true` |
| Table | 无外层宽度默认 | 默认 `width:100%;height:100%` | 无显式容器宽度须 `width:"unset"` |
| Tree | 默认单选 | `enableMultiSelect` 默认 true | 单选树必须 `enableMultiSelect={false}` |
| Steps | `labelPlacement` 默认 horizontal | 默认 vertical | 必须显式 `labelPlacement="horizontal"` |
| Tabs | 无 draggable | `draggable` 默认 true | 必须显式 `draggable={false}` |
| Collapse→Panel | `accordion` true=手风琴 | `enableMultiExpand={false}`=手风琴 | 语义取反 |
| Menu→Accordion | `inlineCollapsed` true=收起 | `expanded=true`=收起 | 语义取反 |
| PanelItem | — | `closable` 默认 true | 须显式 `closable={false}` |

---

## 四、横切类：回调签名本质不同（生成阶段须按 eview 签名写）

这些不是屏蔽项，但若生成阶段按 antd 签名写，迁移后会静默 bug：

| 组件 | antd 签名 | eview 签名 |
|---|---|---|
| Input/TextField | `onChange(event)` | `onChange(value, oldValue, event)` |
| TextArea | `onChange(event)` | `onChange(targetValue, value, event)` |
| Select(单选) | `onChange(value, option)` | `onChange(value, oldValue, text, oldText, event)` 五参 |
| MultipleSelect | `onChange(value)` | `onChange(value[], changeValue[], event)` 三参 |
| InputSelect | `onChange(value)` | `onChange(value, oldValue)` 两参 |
| Rate | `onChange(value)` | `onClick(value)`（无 onChange） |
| Switch/Toggle | `onChange(checked, event)` | `onToggle(value)` |
| Checkbox | `onChange(e)` 读 `e.target.checked` | `onChange(value, checked, event, additionalData)`（次参才是 checked） |
| DatePicker | `onChange(date, dateString)` | `onChange(dateString, date, target?, dstDate?)`（顺序反转） |
| TimePicker | `onChange(time, timeString)` dayjs | `onChange(string[])` |
| Tree | `onCheck(checkedKeys, info)` | `onCheck(keys, node)` |
| Tree | `onSelect(keys, info)` 取 `info.node` | `onSelect(keys, node, event)`（node 是组件对象，主键取 `node.props.eventKey`） |
| Tabs | `onChange(key)` | `onClick(index, title, event)`（index 非 key） |
| Table render | `render(text, record, index)` 取第 2 参 | `(cellValue, rowData, options, row, isEdit)` 行数据取 `row.rawData` |
| Dropdown | `menu.onClick({key, domEvent})` | `onItemClick(item, event)`（首参是菜单项，`value=0` 有效） |
| Menu | `onClick({key, keyPath, item, domEvent})` | `onClick(node)`（取 `node.value`） |
| Modal→Dialog | `onCancel` 自动关 | `onClose` 不自动关（须自己 setIsOpen(false)） |
| Drawer | `onClose` 自动关 | `onClose(isShowDrawer)` 不自动关 |

---

## 五、横切类：命令式 API → 声明式（API 形态无法直接转换）

| antd 命令式 | eview 目标态 | 屏蔽点 |
|---|---|---|
| `Modal.confirm/info/success/warning/error()` | `<MessageDialog type isOpen>` 声明式 | instance.update/close/destroy、`Modal.useModal()`、`Modal.destroyAll()` |
| `message.open/loading/success/error/info/warning/warn()` | `<DivMessage display type>` 渲染式 | `message.useMessage()`、`message.destroy()`、`message.config()`、key 替换链式 |
| `notification.open/success/info/warning/error()` | `<DivMessage display type>` 渲染式 | `notification.useNotification()`、`notification.destroy()`、`notification.config()`、placement/top/stack/maxCount |

**DivMessage type 枚举仅 `default/success/error/warn`**：无 `info`/`warning`，写 `type="info"` 即错。

---

## 六、未决策项

> 已决策的 9 项已合入各组件文件对应章节。下表仅列尚未决策的项。

| 组件 | 未决策项 | 说明 |
|---|---|---|
| InputNumber | `mode="spinner"`+`variant="outlined"`（ict-coder spec 自定义约定） | antd 标准 InputNumber 无 `mode` prop，spec 此约定来源不明；建议移除该约定，待用户定夺 |

---

## 七、落地建议

以上清单是**分析底稿**。落地到 ict-coder 时，建议：

1. **整组件禁用**（加入 SKILL.md Constraints 的 banned 列表）：Progress、ColorPicker、Anchor、Collapse（已 banned）、Menu `mode="horizontal"`。
2. **逐组件 spec 增补「eview 迁移约束」段**：在 `references/component/{Name}.md` 的 Don'ts 里，把上表「需屏蔽」的 prop 逐条列为禁用，并标注「为 eview-react 迁移预留」。
3. **默认值反向坑**单独成段：生成阶段对 Carousel/Table/Tree/Steps/Tabs/Collapse/Menu 必须显式声明对应 prop，不能依赖默认值。
4. **回调签名**在 spec 里直接要求按 eview 签名写（而非 antd 签名），从源头消除静默 bug。
5. **命令式 API**（message/notification/Modal.confirm）在 spec 里约束为「声明式 state 驱动」写法，禁止命令式 instance 链式调用。


## 未决策项

> 已决策的 9 项已合入各组件文件对应章节。此处仅列未决策项。

### InputNumber
- **【未决策·待定】`mode="spinner"`+`variant="outlined"`（ict-coder spec 自定义约定）→ 建议移除该约定**。
  理由：antd 5.29.3 标准 InputNumber **无 `mode` prop**，`variant` 存在但 `mode` 是无效属性；该 spec 约定与 eview 转换无关且会写出非法 prop。spec 应改为标准 antd InputNumber 用法，迁移时由 umd-to-eview 转 Spinner。
  > 此项未采纳写入 spec，待用户最终定夺。
