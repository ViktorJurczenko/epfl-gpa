import { useState } from "react";

interface AccordionProp {
    items: string[];
    header: string;
    selectedItem: string;
    setSelectedItem: (item: string) => void;
}

function AccordionSelect({ items, header, selectedItem, setSelectedItem }: AccordionProp) {
    // Track if the accordion is clicked or not
    const [open, setOpen] = useState(-1);

    const toggleAccordion = () => {
        // If the accordion is already open, close it. Otherwise, open it.
        setOpen(open === 1 ? -1 : 1);
    };

    const toggleSelected = (index: number) => {
        setSelectedItem(selectedItem === items[index] ? header : items[index])
    }


    return (
        <div className="accordion">
            <div className="accordion-item">
                <h2 className="accordion-header">
                    <button
                        className={`accordion-button ${open === 1 ? "" : "collapsed"}`}
                        type="button"
                        onClick={toggleAccordion}
                        aria-expanded={open === 1}
                        aria-controls="collapse"
                    >
                        {selectedItem}
                    </button>
                </h2>
            </div>
            {items.map((item, index) => (
                <div
                    id={`collapse-${index}`}
                    className={`accordion-collapse collapse ${open === 1 ? "show" : ""}`}
                    aria-labelledby={`heading-${index}`}
                >
                    <div className="accordion-body">
                        <ul className="list-group">
                            <li
                                className={
                                    selectedItem === items[index]
                                    ? "list-group-item active"
                                    : "list-group-item"
                                }
                                key={item}
                                onClick={() => toggleSelected(index)}
                            >
                                {item}
                            </li>
                        </ul>
                    </div>
                </div>
            ))}
        </div>
    );
}

export default AccordionSelect;