const INITIAL_CALLS = [
    { id: 101, code: '10-90', title: 'ART GALLERY', loc: 'Vinewood Blvd', attached: ['u2', 'u3'], alert: 'NONE', radio: '5', priority: 'High', vehicle: 'Unknown', direction: 'North Bound', timestamp: Date.now() - 120000, isPrimary: true, docId: 101 },
    { id: 102, code: '10-11', title: 'TRAFFIC STOP', loc: 'Route 68', attached: ['u6'], alert: 'NONE', radio: '1', priority: 'Low', vehicle: 'Red Sedan', direction: 'Stationary', timestamp: Date.now() - 60000, isPrimary: true, docId: 102 },
    { id: 103, code: '911', title: 'HOUSE FIRE', loc: 'Rockford Hills', attached: [], alert: 'NONE', radio: '2', priority: 'Critical', vehicle: 'N/A', direction: 'N/A', timestamp: Date.now(), isPrimary: true, docId: 103 },
    { id: 104, code: '211', title: 'STORE ROBBERY', loc: 'Paleto Bay', attached: [], alert: 'NONE', radio: '3', priority: 'High', vehicle: 'SUV', direction: 'N/A', timestamp: Date.now() + 1000, isPrimary: true, docId: 104 },
];

const INITIAL_REPORTS = [
    { id: 6, reportNumber: 6, title: 'Vehicle Impound for State Inspection', officer: 'P. Green', date: '2024-10-28', timestamp: 1680000006000, status: 'Closed', severity: 'Low', narrative: 'Vehicle towed to state facility for inspection hold.', location: 'Tow Yard A', type: 'STATE IMPOUND', charges: [], images: [], officersInvolved: [], personsInvolved: [], vehiclesInvolved: [], linkedReports: [] },
    { id: 5, reportNumber: 5, title: 'Warrant Execution - Drug Trafficking', officer: 'T. Jones', date: '2024-10-27', timestamp: 1680000005000, status: 'Active', severity: 'High', narrative: 'Search warrant executed at 555 Maple Ave. Two arrests made. Evidence seized.', location: '555 Maple Ave', type: 'WARRANT', charges: [], images: [], officersInvolved: [], personsInvolved: [], vehiclesInvolved: [], linkedReports: [] },
    {
        id: 4, reportNumber: 4, title: 'Assault - Domestic Dispute', officer: 'K. Davis', date: '2024-10-27', timestamp: 1680000004000, status: 'Active', severity: 'Medium', narrative: 'Response to 911 call regarding a loud argument. One party sustained minor injuries. Suspect detained for questioning.', location: 'Apt 4B, Elm St', type: 'INCIDENT', charges: [
            { charge: 'Domestic Battery', fine: 1500, time: 15, fixed: true, guilty: true },
            { charge: 'Disorderly Conduct', fine: 500, time: 10, fixed: false, guilty: true }
        ], images: ['https://placehold.co/100x70/3b82f6/ffffff?text=EVID1'],
        officersInvolved: [{ id: 484, name: 'Rauna Pandit' }, { id: 474, name: 'Sikander Singh Rathore' }],
        personsInvolved: [{ cid: 6740, name: 'NIKHIL SHARMA', role: 'Criminal' }, { cid: 101, name: 'Jane Doe', role: 'Victim' }],
        vehiclesInvolved: [{ plate: 'LIC-XXX111', make: 'Ford Sedan' }],
        linkedReports: [{ reportNumber: 5224, title: 'Previous Drug Bust' }]
    },
    { id: 3, reportNumber: 3, title: 'Missing Person - Juvenile', officer: 'A. Miller', date: '2024-10-26', timestamp: 1680000003000, status: 'Pending', severity: 'Urgent', narrative: '15-year-old female, last seen wearing a blue hoodie and jeans. Contact family immediately if located. Search grid initiated.', location: 'Oakwood Residence', type: 'BOLO', charges: [], images: [], officersInvolved: [], personsInvolved: [], vehiclesInvolved: [], linkedReports: [] },
    { id: 2, reportNumber: 2, title: 'Traffic Stop & Citation', officer: 'M. Chen', date: '2024-10-26', timestamp: 1680000002000, status: 'Closed', severity: 'Low', narrative: 'Vehicle stopped for speeding (45 in a 30 zone). Driver was compliant. Citation issued. Vehicle description: 2018 Toyota Camry, red.', location: 'Hwy 101', type: 'REPORT', charges: [], images: [], officersInvolved: [], personsInvolved: [], vehiclesInvolved: [], linkedReports: [] },
    { id: 1, reportNumber: 1, title: 'Felony Vandalism', officer: 'J. Smith', date: '2024-10-25', timestamp: 1680000001000, status: 'Active', severity: 'High', narrative: 'Witness reported large scale property damage at the municipal park. Suspect described as a white male, mid-30s, driving a black pickup. Estimated damage: $15,000.', location: '123 Main St', type: 'INCIDENT', charges: [], images: [], officersInvolved: [], personsInvolved: [], vehiclesInvolved: [], linkedReports: [] },
];
