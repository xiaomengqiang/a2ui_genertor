import EuiTextField from "@cloudsop/eview-ui/TextField";
import './TextField.css';

export default function TextField(props) {
    const { className, prefix, suffix, style, ...restProps } = props
    return (prefix || suffix) ?
        <div className={`euiTextField-custom ${className ?? ""}`} style={style ?? {}}>
            <EuiTextField {...restProps} />
            {
                prefix ? <span className="prefix-wrapper">{prefix}</span> : null
            }
            {
                suffix ? <span className="suffix-wrapper">{suffix}</span> : null
            }
        </div >
        :
        <EuiTextField className={`euiTextField-custom ${className ?? ""}`} style={style ?? {}} {...restProps} />
}
