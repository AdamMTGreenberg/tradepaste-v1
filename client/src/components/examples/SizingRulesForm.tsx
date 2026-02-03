import SizingRulesForm from '../SizingRulesForm';

export default function SizingRulesFormExample() {
  return (
    <div className="p-6 max-w-2xl">
      <SizingRulesForm 
        onSave={(rules) => console.log('Rules saved:', rules)}
      />
    </div>
  );
}
