import EuiDragInput from "@cloudsop/eview-ui/DragInput";
import "./DragInput.css";

export default function DragInput(props) {
    const { className, ...restProps } = props;
    return <EuiDragInput className={`euiDragInput-custom ${className ?? ""}`} {...restProps} />;
}
