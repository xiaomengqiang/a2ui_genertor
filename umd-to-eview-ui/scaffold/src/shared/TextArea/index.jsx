import EuiTextArea from "@cloudsop/eview-ui/TextArea";
import "./TextArea.css";

export default function TextArea(props) {
    const { className, ...restProps } = props;
    return <EuiTextArea className={`euiTextArea-custom ${className ?? ""}`} {...restProps} />;
}
