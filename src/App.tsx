import { useState } from "react";
import AccordionSelect from "./AccordionSelect";

function App() {
  let accordionList: string[] = ['Computer Science', 'Microtech'];
  let accordionHeader: string = "Select your EPFL faculty";

  const [selectedFac, setSelectedFac] = useState(accordionHeader);

  return (
    <>
    <div className="container text-center">
      <div className="row">
        <div className="col">
          <AccordionSelect 
            items={accordionList} 
            header={accordionHeader}
            selectedItem={selectedFac}
            setSelectedItem={setSelectedFac}
          />
        </div>
      </div>
    </div>
    </>
  );
}

export default App
