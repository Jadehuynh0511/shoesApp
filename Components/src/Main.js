import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import Home from '../Pages/Home';
import SeeAll from '../Pages/SeeAll';
import Item from '../Pages/Item';
import Search from '../Pages/Search';

import BuyNow from '../Pages/BuyNow';

const Stack= createNativeStackNavigator();
export default function Main() {
  return (
    <Stack.Navigator
    screenOptions={{headerShown: false}}
    >
        <Stack.Screen name='Home' component={Home}/>
        <Stack.Screen name='SeeAll' component={SeeAll}/>
        <Stack.Screen name='Item' component={Item}/>
        <Stack.Screen name='Search' component={Search}/>
    
      <Stack.Screen name='Buy Now' component={BuyNow}/>
     
        
    </Stack.Navigator>
  )
}
