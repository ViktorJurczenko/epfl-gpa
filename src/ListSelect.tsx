interface ListProps {
    items: string[];
    selectedItem: string;
    setSelectedItem: (item: string) => void;
}

function ListSelect({ items, selectedItem, setSelectedItem }: ListProps) {
    return (
        <>
        <ul 
            className="list-group position-absolute w-100 m-0 p-0 border-0"
            style={{zIndex: 9999}} // Highest displayed
        >
            {items.map(i => 
                <li
                    className={
                    selectedItem === i ? "list-group-item active" : "list-group-item"}
                    key={i}
                    onClick={() => setSelectedItem(i)}
                >
                    {i}
                </li>
            )}  
        </ul>
        </>
    );
}

export default ListSelect;